# Copyright (c) 2026 Antonio Saragga Seabra
# SPDX-License-Identifier: MIT

# Pollis: installs DuckDB (Pollis' fork, which uses the DuckDB engine of Pollis), DBInterface, Tables, the
# PollisDatasets, PollisJournals, PollisReferences, PollisRSS, PollisBenchmarks and PollisKnowledge, keeps them up to date, copies the references of
# PollisReferences beside those Pollis came with and the feeds of PollisRSS where Pollis reads them, and makes the six
# built-in databases together: PollisDatasets, PollisRSS (empty until feeds are read), PollisJournals, PollisReferences,
# PollisBenchmarks and PollisCompetitions (the catalogue of PollisCompetitions.jl and views over the competitions downloaded). Run by the Julia extension in a terminal of its own when the REPL reports that something is missing
# (PollisDB.needs_install), as install_revise.jl is for Revise.
include(joinpath(@__DIR__, "PollisDB.jl"))
# Why it runs, as the REPL found at its start
for reason in filter(!isempty, split(get(ENV, "POLLIS_INSTALL_REASONS", ""), '\n'))
    println("Pollis: ", reason, ".")
end
PollisDB.install()
PollisDB.catalogue()
PollisDB.copy_package_data()
PollisDB.build()
PollisDB.build_rss()
PollisDB.build_journals()
PollisDB.build_britannica()
PollisDB.build_larousse()
PollisDB.build_references()
PollisDB.build_benchmarks()
PollisDB.build_competitions()
