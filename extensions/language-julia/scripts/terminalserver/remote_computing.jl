# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: MIT

# The functions of Explore > Remote Computing and of Explore > Automatic Text Transcription > Tune GPU Settings, loaded into Main as the module RemoteComputing by Pollis.remote_computing():
# a Julia job sent to another computer, your own by SSH (a rented cloud GPU among them), Kaggle's by its API, or Google
# Colab's as a notebook of Julia you upload, run there, and its results brought back to the folder remote of the Pollis Cabinet.
# A job is a Julia file that writes its results to the folder POLLIS_RESULTS names, results.toml among them.
module RemoteComputing

using HTTP, JSON3, TOML, Base64, Dates, Tar

export ssh_machine, install_julia, kaggle_account, colab, seshat_settings_job, julia_job
export start, status, wait_for, stop, fetch_results, import_results, open_run, show_results

"""Where the runs are kept: the folder remote of the Pollis Cabinet, else of ~/.pollis."""
runs_folder() = joinpath(get(ENV, "POLLIS_CABINET", joinpath(homedir(), ".pollis")), "remote")

"""The command that installs Julia, by juliaup, for the user who runs it, on Linux and macOS."""
const INSTALL_JULIA = "curl -fsSL https://install.julialang.org | sh -s -- --yes"

abstract type Service end

"""A computer reached by SSH, `host` as `ssh` takes it (`user@address`, or a name of ~/.ssh/config), with Julia at `julia`."""
struct SSHMachine <: Service
	host::String
	julia::String
end

"""A Kaggle account, `user`, whose notebooks run the jobs on Kaggle's GPUs."""
struct KaggleAccount <: Service
	user::String
end

"""
Google Colab: a notebook written for you to upload and run there. Its results come back by Google Drive (`results` is
`"drive"`), written there by the notebook and brought to this computer by Google Drive for desktop, or by download
(`"download"`), from Colab's Files pane to Downloads.
"""
struct ColabNotebook <: Service
	results::String
end

Base.show(io::IO, m::SSHMachine) = print(io, "SSHMachine(", m.host, ")")
Base.show(io::IO, k::KaggleAccount) = print(io, "KaggleAccount(", k.user, ")")
Base.show(io::IO, c::ColabNotebook) = print(io, "ColabNotebook(results by ", c.results == "drive" ? "Google Drive" : "download", ")")

"""A job: its name (for folders), its title, the Julia code it runs and the environment variables it is given."""
struct Job
	name::String
	title::String
	script::String
	environment::Dict{String, String}
end

"""A run of a job on a service, with the folder of its files here, saved there as run.toml."""
struct Run
	service::Service
	job::String
	folder::String
	remote::String
	process::Int
	url::String
	started::DateTime
end

# ---------------------------------------------------------------------------------------------------------------------
# SSH

shell_quote(s::AbstractString) = "'" * replace(s, "'" => "'\\''") * "'"

ssh_command(host, command) = `ssh -o BatchMode=yes -o ConnectTimeout=20 $host $command`

"""Runs `command` in the shell of `host`, and gives whether it succeeded, its exit code and what it printed."""
function remote_output(host::AbstractString, command::AbstractString)
	out, err = IOBuffer(), IOBuffer()
	process = run(pipeline(ignorestatus(ssh_command(host, command)); stdout = out, stderr = err))
	(success = process.exitcode == 0, code = process.exitcode, out = String(take!(out)), err = String(take!(err)))
end

function check_ssh()
	Sys.which("ssh") === nothing && error("Remote Computing needs ssh, which this computer does not have: install OpenSSH's client.")
end

function connection_error(host, result)
	error("SSH could not sign in to $host without a password ($(strip(result.err))). Make a key with `ssh-keygen -t ed25519` " *
		"and copy it there with `ssh-copy-id $host`, in a terminal, and try again: Remote Computing signs in by keys alone.")
end

"""
    ssh_machine(host; julia = "julia")

The computer `host` (`user@address`, or a name of ~/.ssh/config), reached by SSH with a key: checks that it answers
without a password, and prints its system, its GPUs and its Julia. Julia is `julia` on its path, else juliaup's in
~/.juliaup/bin; install_julia installs it there when there is none.
"""
function ssh_machine(host::AbstractString; julia::AbstractString = "julia")
	check_ssh()
	host = strip(host)
	isempty(host) && error("Type the address of the machine in Step 2, as user@address or a name of ~/.ssh/config.")
	about = remote_output(host, "uname -sm; command -v nvidia-smi >/dev/null 2>&1 && nvidia-smi --query-gpu=name,memory.total " *
		"--format=csv,noheader; command -v rocminfo >/dev/null 2>&1 && rocminfo | grep -m 2 -i 'marketing name'; " *
		"[ \"\$(uname)\" = Darwin ] && sysctl -n machdep.cpu.brand_string; true")
	about.code == 255 && connection_error(host, about)
	println("$host: ", join(split(strip(about.out), '\n'), "; "))
	found = julia_at(host, julia)
	found === nothing ? println("$host has no Julia: install it with the action Install Julia on the Machine.") :
		println("Julia: ", found.version, " (", found.path, ")")
	SSHMachine(host, found === nothing ? julia : found.path)
end

"""The path and version of Julia on `host`: `julia`, or juliaup's when `julia` is not found; nothing when there is none."""
function julia_at(host, julia)
	for path in unique([julia, "\$HOME/.juliaup/bin/julia"])
		result = remote_output(host, "$path --version")
		result.success && return (path = path, version = strip(result.out))
	end
	nothing
end

"""
    install_julia(machine)

Installs Julia on `machine`, by juliaup, in ~/.juliaup of its user, and gives the machine with that Julia.
"""
function install_julia(machine::SSHMachine)
	println("Installing Julia on $(machine.host) with juliaup...")
	result = remote_output(machine.host, INSTALL_JULIA)
	print(result.out)
	result.success || error("juliaup could not install Julia on $(machine.host): $(strip(result.err))")
	found = julia_at(machine.host, "\$HOME/.juliaup/bin/julia")
	found === nothing && error("Julia was installed on $(machine.host), but \$HOME/.juliaup/bin/julia does not run there.")
	println("Julia: ", found.version)
	SSHMachine(machine.host, found.path)
end

"""
    start(service, job)
    start(kaggle_account, job; accelerator = "NvidiaTeslaT4")

Starts `job` on `service` and gives its run, whose files are kept in a folder of its own of the folder remote of the Pollis
Cabinet: by SSH, Julia started on the machine in ~/pollis-remote, where it goes on when the connection ends; on Kaggle,
a private notebook run on the GPU `accelerator`, NvidiaTeslaT4 (T4 ×2) or NvidiaL4 (L4); for Colab, the notebook to upload.
"""
function start end

function start(machine::SSHMachine, job::Job)
	check_ssh()
	folder = new_folder(job)
	remote = "pollis-remote/" * basename(folder)
	write(joinpath(folder, "job.jl"), job.script)
	made = remote_output(machine.host, "mkdir -p $(shell_quote(remote))/results")
	made.code == 255 && connection_error(machine.host, made)
	made.success || error("Could not make $remote on $(machine.host): $(strip(made.err))")
	run(`scp -q -o BatchMode=yes $(joinpath(folder, "job.jl")) $(machine.host):$remote/job.jl`)
	environment = join(("$name=$(shell_quote(value))" for (name, value) in job.environment), " ")
	launched = remote_output(machine.host, "cd $(shell_quote(remote)) && POLLIS_RESULTS=\"\$PWD/results\" JULIA_NUM_THREADS=auto " *
		"$environment nohup $(machine.julia) --startup-file=no job.jl > log.txt 2>&1 < /dev/null & echo \$!")
	launched.success || error("The job did not start on $(machine.host): $(strip(launched.err))")
	saved(Run(machine, job.name, folder, remote, parse(Int, strip(launched.out)), "", now()))
end

function status(run::Run, machine::SSHMachine)
	result = remote_output(machine.host, "cd $(shell_quote(run.remote)) && if kill -0 $(run.process) 2>/dev/null; then echo running; " *
		"elif [ -f results/results.toml ]; then echo complete; else echo error; fi; tail -n 3 log.txt")
	result.code == 255 && connection_error(machine.host, result)
	lines = split(strip(result.out), '\n')
	first(lines) in ("running", "complete", "error") || return (state = :error, message = "no run in $(run.remote) on $(machine.host)")
	(state = Symbol(first(lines)), message = join(lines[2:end], "\n"))
end

function stop(run::Run, machine::SSHMachine)
	remote_output(machine.host, "kill $(run.process) 2>/dev/null")
	println("Stopped the job on $(machine.host).")
end

function fetch_files(run::Run, machine::SSHMachine)
	Base.run(ignorestatus(`scp -q -r -o BatchMode=yes $(machine.host):$(run.remote)/results $(run.folder)`))
	Base.run(ignorestatus(`scp -q -o BatchMode=yes $(machine.host):$(run.remote)/log.txt $(run.folder)`))
end

# ---------------------------------------------------------------------------------------------------------------------
# Kaggle

const KAGGLE = "https://api.kaggle.com/v1/kernels.KernelsApiService/"

function kaggle_headers()
	token = get(ENV, "KAGGLE_API_TOKEN", "")
	authorisation = isempty(token) ? "Basic " * base64encode(ENV["KAGGLE_USERNAME"] * ":" * ENV["KAGGLE_KEY"]) : "Bearer " * token
	["Authorization" => authorisation, "Content-Type" => "application/json", "User-Agent" => "Pollis"]
end

"""Calls the method `method` of Kaggle's notebook API with `request`, and gives its answer."""
function kaggle_call(method::AbstractString, request)
	response = HTTP.post(KAGGLE * method, kaggle_headers(), JSON3.write(request); status_exception = false, readtimeout = 120)
	body = String(response.body)
	response.status == 401 && error("Kaggle refused the credentials: set them again on the Credentials line, with a key from " *
		"kaggle.com, Settings, API, Create New Token.")
	response.status == 200 || error("Kaggle answered $(response.status) to $method: $(first(body, 400))")
	JSON3.read(isempty(body) ? "{}" : body)
end

"""
    kaggle_account()

The Kaggle account of the credentials set on the Credentials line (KAGGLE_USERNAME and KAGGLE_KEY): checks that Kaggle
takes them. Kaggle runs a notebook on a GPU, with the internet a job needs to install Julia, only for an account whose
phone number is verified.
"""
function kaggle_account()
	user = strip(get(ENV, "KAGGLE_USERNAME", ""))
	(isempty(user) || isempty(get(ENV, "KAGGLE_KEY", "")) && isempty(get(ENV, "KAGGLE_API_TOKEN", ""))) &&
		error("Set your Kaggle credentials on the Credentials line, below Powered by: your username and a key from kaggle.com, Settings, API.")
	kaggle_call("ListKernels", (user = user, pageSize = 1))
	println("Kaggle: signed in as $user. GPUs and the internet need a verified phone number, in kaggle.com, Settings.")
	KaggleAccount(user)
end

slug(title) = strip(replace(lowercase(title), r"[^a-z0-9]+" => "-"), '-')

"""
The Python script of the notebook that installs Julia and runs `job` on Kaggle, its results in `results`, as Kaggle runs
notebooks of Python alone; `offline` is what it says when the notebook has no internet, which juliaup and the job need.
"""
function python_runner(job::Job, results::AbstractString; offline::AbstractString = "")
	environment = merge(job.environment, Dict("POLLIS_RESULTS" => results, "JULIA_NUM_THREADS" => "auto"))
	"""
	# Pollis, Remote Computing: installs Julia with juliaup and runs the Julia job $(job.title), its results in $results
	import base64, glob, os, shutil, subprocess, sys, urllib.request
	job = base64.b64decode("$(base64encode(job.script))").decode()
	with open("/tmp/job.jl", "w") as file:
	    file.write(job)
	if shutil.which("nvidia-smi"):
	    subprocess.run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader"])
	try:
	    installer = urllib.request.urlopen("https://install.julialang.org", timeout = 60).read()
	except OSError as error:
	    sys.exit("This notebook has no internet, which installing Julia needs (" + str(error) + "). $offline")
	subprocess.run(["sh", "-s", "--", "--yes"], input = installer, check = True)
	environment = dict(os.environ, **$(JSON3.write(environment)))
	# Julia's packages bring their own libraries: of the image's folders of libraries (its CUDA, for PyTorch, would be loaded
	# in place of CUDA.jl's), only those of the GPU's driver are kept, which CUDA.jl takes from the system
	environment.pop("LD_PRELOAD", None)
	drivers = [folder for folder in os.environ.get("LD_LIBRARY_PATH", "").split(":") if folder and glob.glob(os.path.join(folder, "libcuda.so*"))]
	print("Folders of libraries kept:", drivers)
	if drivers:
	    environment["LD_LIBRARY_PATH"] = ":".join(drivers)
	else:
	    environment.pop("LD_LIBRARY_PATH", None)
	julia = os.path.expanduser("~/.juliaup/bin/julia")
	result = subprocess.run([julia, "--startup-file=no", "/tmp/job.jl"], env = environment)
	if result.returncode != 0:
	    sys.exit(result.returncode)
	"""
end

function start(account::KaggleAccount, job::Job; accelerator::AbstractString = "NvidiaTeslaT4")
	folder = new_folder(job)
	title = "Pollis " * job.title
	reference = account.user * "/" * slug(title)
	text = python_runner(job, "/kaggle/working/results"; offline = "Kaggle gives the internet, and GPUs, only to an account " *
		"whose phone number is verified: kaggle.com, Settings, Phone Verification.")
	write(joinpath(folder, "job.jl"), job.script)
	write(joinpath(folder, "kaggle.py"), text)
	answer = kaggle_call("SaveKernel", (slug = reference, newTitle = title, text = text, language = "python", kernelType = "script",
		isPrivate = true, enableGpu = true, enableInternet = true, machineShape = accelerator, datasetDataSources = String[],
		competitionDataSources = String[], kernelDataSources = String[], modelDataSources = String[], categoryIds = String[]))
	refused = something(get(answer, :error, nothing), "")
	isempty(refused) || error("Kaggle did not take the notebook: $refused")
	url = string(get(answer, :url, "https://www.kaggle.com/code/$reference"))
	println("Kaggle runs $title, version $(get(answer, :versionNumber, 1)): $url")
	saved(Run(account, job.name, folder, reference, 0, url, now()))
end

function status(run::Run, account::KaggleAccount)
	user, kernel = split(run.remote, '/')
	answer = kaggle_call("GetKernelSessionStatus", (userName = user, kernelSlug = kernel))
	state = string(something(get(answer, :status, nothing), "QUEUED"))
	failure = string(something(get(answer, :failureMessage, nothing), ""))
	(state = state == "COMPLETE" ? :complete : state in ("QUEUED", "RUNNING", "NEW_SCRIPT") ? :running : :error,
		message = state == "QUEUED" ? "waiting for a GPU" : lowercase(replace(state, '_' => ' ')) * (isempty(failure) ? "" : ": " * failure))
end

stop(run::Run, ::KaggleAccount) =
	println("Stop the run on Kaggle, at $(run.url), with Stop Session: Kaggle's API stops only sessions it started itself.")

function fetch_files(run::Run, account::KaggleAccount)
	user, kernel = split(run.remote, '/')
	answer = kaggle_call("ListKernelSessionOutput", (userName = user, kernelSlug = kernel, pageSize = 200))
	haskey(answer, :log) && write(joinpath(run.folder, "log.txt"), kaggle_log(string(answer.log)))
	for file in get(answer, :files, [])
		name = replace(string(file.fileName), r"^/?(kaggle/working/)?" => "")
		path = joinpath(run.folder, name)
		mkpath(dirname(path))
		response = HTTP.get(string(file.url); status_exception = false)
		response.status == 200 || (response = HTTP.get(string(file.url), kaggle_headers(); status_exception = false))
		response.status == 200 ? write(path, response.body) : @warn "Kaggle did not give $name ($(response.status))."
	end
end

"""The text of Kaggle's log, which is JSON, a list of what each stream printed."""
function kaggle_log(log::AbstractString)
	try
		join((string(get(entry, :data, "")) for entry in JSON3.read(log)), "")
	catch
		log
	end
end

# ---------------------------------------------------------------------------------------------------------------------
# Google Colab

"""
    colab(; results = "drive")

Google Colab, which has no interface for running a notebook from another program: start writes the notebook to upload.
Its results come back by Google Drive (`results = "drive"`), which needs Google Drive for desktop on this computer, or
by download (`results = "download"`).
"""
function colab(; results::AbstractString = "drive")
	results in ("drive", "download") || error("Colab's results come back by \"drive\" or \"download\", not $(repr(results)).")
	if results == "drive"
		drive = google_drive()
		drive === nothing && error("Google Drive for desktop is not on this computer, so Pollis cannot see your Google Drive: " *
			"install it from Google, or choose By Download in Step 2.")
		println("Your Google Drive, as Google Drive for desktop shows it here: ", drive)
	end
	ColabNotebook(results)
end

"""
The folder My Drive of Google Drive for desktop on this computer: that of POLLIS_GOOGLE_DRIVE when it is set, else the
one Drive for desktop makes, in ~/Library/CloudStorage on macOS, on a drive letter on Windows; nothing when there is none.
"""
function google_drive()
	named = get(ENV, "POLLIS_GOOGLE_DRIVE", "")
	isempty(named) || return isdir(named) ? named : nothing
	if Sys.isapple()
		storage = joinpath(homedir(), "Library", "CloudStorage")
		isdir(storage) || return nothing
		for entry in readdir(storage)
			startswith(entry, "GoogleDrive-") && isdir(joinpath(storage, entry, "My Drive")) && return joinpath(storage, entry, "My Drive")
		end
	elseif Sys.iswindows()
		for letter in 'D':'Z'
			isdir("$(letter):\\My Drive") && return "$(letter):\\My Drive"
		end
	end
	nothing
end

# The places a Colab run's results come back to, here: by Google Drive, its folder Pollis/<run>, where the notebook writes
# results.tar and then done; by download, <run>.tar in Downloads
drive_results(run::Run) = (drive = google_drive(); drive === nothing ? nothing : joinpath(drive, "Pollis", basename(run.folder)))
downloaded_results(run::Run) = joinpath(homedir(), "Downloads", basename(run.folder) * ".tar")

"""The results.tar of a Colab run, once it has come back by Google Drive or by download; nothing until then."""
function colab_results(run::Run)
	folder = drive_results(run)
	folder !== nothing && isfile(joinpath(folder, "done")) && isfile(joinpath(folder, "results.tar")) && return joinpath(folder, "results.tar")
	isfile(downloaded_results(run)) ? downloaded_results(run) : nothing
end

# The cell that mounts Google Drive, Python and Julia at once: under Python it mounts Drive, and under Julia it is a
# comment, as #= opens a comment of Julia that =# closes, and Python reads the first and last lines as comments
const MOUNT_DRIVE = """
	#= Run this cell alone, under Python, before Run All under Julia: see the first cell. Under Julia it is a comment.
	from google.colab import drive; drive.mount("/content/drive")
	# =#
	"""

function start(colab::ColabNotebook, job::Job)
	folder = new_folder(job)
	run_name = basename(folder)
	write(joinpath(folder, "job.jl"), job.script)
	cell(kind, source) = Dict{String, Any}("cell_type" => kind, "metadata" => Dict(), "source" => split(source, r"(?<=\n)"))
	code(source) = merge(cell("code", source), Dict("execution_count" => nothing, "outputs" => []))
	settings = join(("ENV[$(repr(name))] = $(repr(value))" for (name, value) in sort!(collect(merge(job.environment,
		Dict("POLLIS_RESULTS" => "/content/results"))))), "\n")
	by_drive = colab.results == "drive"
	introduction = by_drive ?
		"# $(job.title)\n\nWritten by Pollis for Colab's Julia runtime. Its results come back to Pollis " *
		"by your Google Drive, which this notebook mounts first:\n\n1. Runtime, Change Runtime Type: Python 3 and a GPU.\n" *
		"2. Run the next cell alone, and allow Colab to reach your Google Drive.\n3. Runtime, Change Runtime Type: Julia, " *
		"the same GPU.\n4. Runtime, Run All.\n\nThe last cell writes `results.tar` to `Pollis/$run_name` in your Google Drive, " *
		"which Google Drive for desktop brings to your computer, where Step 5 of its page in Pollis finds it. Without Google " *
		"Drive mounted, it packs `/content/$run_name.tar`, to download from the Files pane, on the left.\n" :
		"# $(job.title)\n\nWritten by Pollis for Colab's Julia runtime: Runtime, Change Runtime " *
		"Type, Julia and a GPU; then Runtime, Run All. The last cell packs the results in `/content/$run_name.tar`: download " *
		"it from the Files pane, on the left, to Downloads, where Step 5 of its page in Pollis finds it.\n"
	notebook = Dict("nbformat" => 4, "nbformat_minor" => 5,
		"metadata" => Dict("accelerator" => "GPU", "colab" => Dict("gpuType" => "T4"),
			"kernelspec" => Dict("name" => "julia", "display_name" => "Julia", "language" => "julia"),
			"language_info" => Dict("name" => "julia")),
		"cells" => [
			cell("markdown", introduction),
			(by_drive ? [code(MOUNT_DRIVE)] : [])...,
			code("# The settings of the job, and the GPU of this runtime\n$settings\n" *
				"Sys.which(\"nvidia-smi\") === nothing ? println(\"No NVIDIA GPU: Runtime, Change Runtime Type, a GPU.\") :\n" *
				"\trun(`nvidia-smi --query-gpu=name,memory.total --format=csv,noheader`)\n" *
				(by_drive ? "isdir(\"/content/drive/MyDrive\") || println(\"Google Drive is not mounted: the results will be " *
					"packed for you to download, as the first cell says.\")\n" : "")),
			job_cells(job.script, cell, code)...,
			code("# The results: to your Google Drive when it is mounted, where Pollis finds them, else packed to download\n" *
				"import Tar\npacked = \"/content/$run_name.tar\"\nrm(packed; force = true)\nTar.create(\"/content/results\", packed)\n" *
				"if isdir(\"/content/drive/MyDrive\")\n\tfolder = \"/content/drive/MyDrive/Pollis/$run_name\"\n\tmkpath(folder)\n" *
				"\tcp(packed, joinpath(folder, \"results.tar\"); force = true)\n\t# written last: Pollis reads results.tar once done is there\n" *
				"\twrite(joinpath(folder, \"done\"), \"\")\n\tprintln(\"The results are in your Google Drive, in Pollis/$run_name: " *
				"Pollis brings them back by itself.\")\nelse\n\tprintln(\"Download \", packed, \" from the Files pane, on the left, to " *
				"Downloads: Pollis brings it back from there.\")\nend\n")])
	path = joinpath(folder, slug(job.title) * ".ipynb")
	write(path, JSON3.write(notebook))
	println("The notebook: $path")
	println(by_drive ? """
		In colab.research.google.com: File, Upload Notebook, this file; then follow its first cell, which mounts your Google
		Drive under Python and runs the job under Julia. Step 5 waits for results.tar in your Google Drive, in Pollis/$run_name.""" :
		"""
		In colab.research.google.com: File, Upload Notebook, this file; Runtime, Change Runtime Type, Julia and a GPU;
		Runtime, Run All. Download /content/$run_name.tar from the Files pane when it ends: Step 5 waits for it in Downloads.""")
	saved(Run(colab, job.name, folder, "", 0, "https://colab.research.google.com", now()))
end

"""
The cells of a job's code: each part that a line `# %% Title` starts, as VS Code and Jupyter mark cells, a heading of
the title and a cell of its code; the lines before the first mark go at the start of the first cell. A job without marks
is one cell.
"""
function job_cells(script::AbstractString, cell, code)
	parts = split(script, r"^# %%"m)
	length(parts) == 1 && return [code(script)]
	preamble, cells = strip(first(parts)), Dict{String, Any}[]
	for (i, part) in enumerate(parts[2:end])
		title, body = strip(first(split(part, '\n'))), join(split(part, '\n')[2:end], '\n')
		isempty(title) || push!(cells, cell("markdown", "## $title\n"))
		push!(cells, code(string(i == 1 && !isempty(preamble) ? preamble * "\n\n" : "", strip(body), "\n")))
	end
	cells
end

status(run::Run, ::ColabNotebook) = colab_results(run) === nothing ?
	(state = :manual, message = "runs in Colab, by hand: its results have not come back yet") :
	(state = :complete, message = "its results have come back from Colab")
stop(::Run, ::ColabNotebook) = println("Stop the run in Colab, with Runtime, Interrupt Execution.")
function fetch_files(run::Run, ::ColabNotebook)
	source = colab_results(run)
	source === nothing && error("The results of the run in Colab have not come back yet: Step 5 waits for them.")
	unpack_results(source, run.folder)
end

# ---------------------------------------------------------------------------------------------------------------------
# Jobs

"""
    seshat_settings_job(; rounds = 5, families = "", revision = "main")

Seshat's GPU Settings: every model family of Seshat.jl timed on the CPU and the GPU of the computer, the GPU with the
defaults of its kind of device and with each other choice of one setting, each checked to read as the CPU does. Seshat.jl
is installed from GitHub at `revision`; `rounds` runs after a first one give each median; `families`, separated by commas,
times those alone, and `All`, or nothing, times every family.
"""
function seshat_settings_job(; rounds::Integer = 5, families::AbstractString = "", revision::AbstractString = "main")
	rounds >= 1 || error("Rounds is a whole number of at least 1.")
	families = lowercase(strip(families)) == "all" ? "" : families
	Job("seshat-settings", "Seshat GPU Settings", read(joinpath(@__DIR__, "remote_seshat_settings.jl"), String),
		Dict("SESHAT_ROUNDS" => string(rounds), "SESHAT_FAMILIES" => strip(families), "SESHAT_REVISION" => strip(revision)))
end

"""
    julia_job(file)

A Julia file of yours as a job: it installs the packages it uses, with Pkg, and writes its results to the folder the
environment variable POLLIS_RESULTS names.
"""
function julia_job(file::AbstractString)
	file = expanduser(strip(file))
	isfile(file) || error("Choose the Julia file of the job in Step 3: $file is not a file.")
	name = slug(splitext(basename(file))[1])
	Job(name, splitext(basename(file))[1], read(file, String), Dict{String, String}())
end

# ---------------------------------------------------------------------------------------------------------------------
# Runs

function new_folder(job::Job)
	folder = joinpath(runs_folder(), Dates.format(now(), "yyyy-mm-dd-HHMMSS") * "-" * job.name)
	mkpath(folder)
end

function saved(run::Run)
	service = run.service isa SSHMachine ? Dict("kind" => "ssh", "host" => run.service.host, "julia" => run.service.julia) :
		run.service isa KaggleAccount ? Dict("kind" => "kaggle", "user" => run.service.user) :
		Dict("kind" => "colab", "results" => run.service.results)
	open(joinpath(run.folder, "run.toml"), "w") do io
		TOML.print(io, Dict("service" => service, "job" => run.job, "remote" => run.remote, "process" => run.process,
			"url" => run.url, "started" => string(run.started)))
	end
	println("The run's files: ", run.folder)
	run
end

"""
    open_run(folder = latest; job = "")

The run whose files are in `folder`, as start saved it in run.toml: when no folder is given, the latest run, or the latest
of the job named `job`.
"""
function open_run(folder::AbstractString = ""; job::AbstractString = "")
	folder = isempty(folder) ? latest_run(job) : folder
	record = TOML.parsefile(joinpath(folder, "run.toml"))
	about = record["service"]
	service = about["kind"] == "ssh" ? SSHMachine(about["host"], about["julia"]) :
		about["kind"] == "kaggle" ? KaggleAccount(about["user"]) : ColabNotebook(get(about, "results", "download"))
	Run(service, record["job"], folder, record["remote"], record["process"], record["url"], DateTime(record["started"]))
end

function latest_run(job::AbstractString = "")
	recorded(folder) = isfile(joinpath(folder, "run.toml")) &&
		(isempty(job) || TOML.parsefile(joinpath(folder, "run.toml"))["job"] == job)
	folders = isdir(runs_folder()) ? filter(recorded, readdir(runs_folder(); join = true)) : String[]
	isempty(folders) && error("No run yet in $(runs_folder()): start one with Step 4.")
	last(sort(folders))
end

"""
    status(run)

Whether `run` is `:running`, `:complete` or ended in an `:error`, with what it printed last; `:manual` for Colab.
"""
status(run::Run) = status(run, run.service)

"""
    stop(run)

Stops `run`: on a machine by SSH, its Julia; on Kaggle and Colab, it says where to stop it.
"""
stop(run::Run) = stop(run, run.service)

"""
    fetch_results(run)

Brings back the results of `run` and its log into its folder, and gives results.toml read, when there is one.
"""
function fetch_results(run::Run)
	fetch_files(run, run.service)
	read_results(run.folder)
end

function read_results(folder)
	path = joinpath(folder, "results", "results.toml")
	isfile(path) || error("The run left no results.toml in $(dirname(path)): its log is $(joinpath(folder, "log.txt")).")
	TOML.parsefile(path)
end

"""
    import_results(tar_or_folder)

The results of a run you ran by hand, in Colab: results.tar, as the notebook's last cell packs them, or a folder of them;
kept in a folder of its own of the runs. Nothing, with what to do, while there is no results.tar yet.
"""
function import_results(source::AbstractString)
	source = expanduser(strip(source))
	if !ispath(source)
		println("""
			There is no results.tar at $source yet. Run the notebook in Colab (Runtime, Run All), download
			/content/results.tar from its Files pane when the last cell has ended, and choose it in Results File, in Step 5.""")
		return nothing
	end
	run_folder = joinpath(runs_folder(), Dates.format(now(), "yyyy-mm-dd-HHMMSS") * "-imported")
	mkpath(run_folder)
	unpack_results(source, run_folder)
	read_results(run_folder)
end

"""Puts the results of `source`, a .tar or a folder, in `results` of `run_folder`, in place of any there."""
function unpack_results(source::AbstractString, run_folder::AbstractString)
	folder = joinpath(run_folder, "results")
	rm(folder; force = true, recursive = true)
	isdir(source) ? cp(source, folder) : Tar.extract(source, folder)
	println("The results: ", folder)
	folder
end

"""
    wait_for(run; every = 60)

Waits for `run` to end, saying how it goes every `every` seconds, then brings back its results with fetch_results and
gives them. Interrupted (Ctrl-C), the run goes on there: wait_for(run), or Step 5 run again, waits on.
"""
function wait_for(run::Run; every::Real = 60)
	run.service isa ColabNotebook && return wait_for_colab(run; every)
	said = ""
	try
		while true
			latest = status(run)
			news = string(latest.state, ": ", latest.message)
			news == said || println(Dates.format(now(), "HH:MM"), "  ", news)
			said = news
			if latest.state === :complete
				results = fetch_results(run)
				notify_pollis("The run of $(run.job) has ended, and its results are back.")
				return results
			end
			if latest.state === :error
				try
					fetch_files(run, run.service)
				catch
				end
				notify_pollis("The run of $(run.job) ended in an error.")
				error("The run ended in an error: its log is $(joinpath(run.folder, "log.txt")).")
			end
			sleep(every)
		end
	catch e
		e isa InterruptException || rethrow()
		println("\nThe run goes on there: run Step 5 again to wait on and bring back its results.")
		nothing
	end
end

"""
Waits for the results of `run` in Colab to come back, by Google Drive or by download, looking every 10 seconds and
saying every `every` seconds how long it has waited; then brings them into the run's folder and gives them.
"""
function wait_for_colab(run::Run; every::Real = 60)
	drive = drive_results(run)
	places = run.service.results == "drive" && drive !== nothing ?
		"in your Google Drive, $(joinpath("Pollis", basename(run.folder))), or as $(basename(downloaded_results(run))) in Downloads" :
		"as $(basename(downloaded_results(run))) in Downloads"
	began, said = now(), -every
	try
		while true
			source = colab_results(run)
			if source !== nothing
				# Drive for desktop may still be bringing results.tar: read it again a little later when it is not whole yet
				try
					unpack_results(source, run.folder)
				catch
					sleep(10)
					unpack_results(source, run.folder)
				end
				notify_pollis("The run of $(run.job) has ended in Colab, and its results are back.")
				return read_results(run.folder)
			end
			waited = (now() - began).value / 1000
			if waited - said >= every
				println(Dates.format(now(), "HH:MM"), "  waiting for the results from Colab, ", round(Int, waited / 60), " min: ", places)
				said = waited
			end
			sleep(10)
		end
	catch e
		e isa InterruptException || rethrow()
		println("\nThe run goes on in Colab: run Step 5 again to wait on for its results.")
		nothing
	end
end

"""Tells Pollis to show `message` as a notification, with the notification `pollis/notify`. Outside Pollis, nothing."""
function notify_pollis(message::AbstractString)
	server = isdefined(Main, :VSCodeServer) ? Main.VSCodeServer : nothing
	(server === nothing || server.conn_endpoint[] === nothing) && return nothing
	try
		server.JSONRPC.send_notification(server.conn_endpoint[], "pollis/notify", Dict("message" => message))
	catch
		# A notification is not worth stopping for
	end
	nothing
end

# ---------------------------------------------------------------------------------------------------------------------
# Results

"""
    show_results(results)

The results of Seshat's GPU Settings as a table: each family's seconds on the CPU and the GPU under each setting, how many
times as fast, and whether it read as the CPU did. Then each setting judged family by family, by its seconds against the
defaults' in each family that read as the CPU under both: their geometric mean, and the families 5 % or more faster and
slower. The defaults timed a second time, `default, again`, show how far two timings of the same settings differ; a
setting faster than the defaults by 3 % more than that is put in the call of `Seshat.set_device_tuning!` that keeps it.
"""
function show_results(results::AbstractDict)
	machine = results["machine"]
	println(machine["gpu"], " (", machine["device"], "), against ", machine["cpu"], ", ", machine["threads"], " threads; Seshat ",
		machine["seshat"], " (", machine["revision"], "), Julia ", machine["julia"], ", the median of ", machine["rounds"], " runs\n")
	rows = results["results"]
	println(rpad("Family", 28), rpad("Setting", 32), lpad("CPU s", 9), lpad("GPU s", 9), lpad("×", 7), "  Same Output")
	for row in rows
		print(rpad(row["family"], 28), rpad(row["setting"], 32))
		haskey(row, "error") ? println("error: ", first(split(row["error"], '\n'))) :
			println(lpad(round(row["cpu_seconds"]; digits = 3), 9), lpad(round(row["gpu_seconds"]; digits = 3), 9),
				lpad(round(row["speedup"]; digits = 2), 7), "  ", row["same_output"] ? "yes" : "no")
	end
	good(row) = !haskey(row, "error") && row["same_output"]
	seconds = Dict((row["family"], row["setting"]) => row["gpu_seconds"] for row in rows if good(row))
	families = unique(row["family"] for row in rows)
	settings = filter(!=("default"), unique(row["setting"] for row in rows))
	# each setting's seconds against the defaults', in each family where both read as the CPU
	ratios(setting) = [(f, seconds[(f, setting)] / seconds[(f, "default")]) for f in families
		if haskey(seconds, (f, setting)) && haskey(seconds, (f, "default"))]
	geometric(r) = isempty(r) ? NaN : exp(sum(log(last(x)) for x in r) / length(r))
	println("\nEach setting against the defaults, family by family (the geometric mean of its seconds over the defaults'):")
	means = Dict{String, Float64}()
	for setting in settings
		r = ratios(setting)
		means[setting] = geometric(r)
		faster = join(("$f $(round(x; digits = 2))" for (f, x) in r if x <= 0.95), ", ")
		slower = join(("$f $(round(x; digits = 2))" for (f, x) in r if x >= 1.05), ", ")
		println("  ", rpad(setting, 32), round(means[setting]; digits = 3))
		println("      5 % or more faster: ", isempty(faster) ? "none" : faster)
		println("      5 % or more slower: ", isempty(slower) ? "none" : slower)
	end
	spread = haskey(means, "default, again") && !isnan(means["default, again"]) ? abs(1 - means["default, again"]) : 0.0
	haskey(means, "default, again") && println("\nThe defaults timed twice differ by ", round(100 * spread; digits = 1),
		" % on the geometric mean: a setting is suggested when it is faster than the defaults by 3 % more than that.")
	chosen = [s for s in settings if s != "default, again" && !isnan(means[s]) && means[s] < 1 - spread - 0.03]
	isempty(chosen) ? println("\nNo setting is faster than the defaults beyond the spread of the timings on this GPU.") :
		println("\nTo keep them, run in Julia on the computer with this GPU:\n  Seshat.set_device_tuning!(:", machine["device"], "; save = true, ",
			join(chosen, ", "), ")\nTwo settings faster alone may not be faster together: run the job again with them set.")
	nothing
end

show_results(run::Run) = show_results(read_results(run.folder))
show_results(::Nothing) = nothing

end
