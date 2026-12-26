/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Antonio Saragga Seabra
 *  Licensed under the GNU Affero General Public License v3.0. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

package com.sun.fortress.interpreter.evaluator;

import com.sun.fortress.interpreter.evaluator.transactions.AtomicArray;
import com.sun.fortress.interpreter.evaluator.values.FObject;
import com.sun.fortress.interpreter.evaluator.values.FString;
import com.sun.fortress.interpreter.evaluator.values.FTuple;
import com.sun.fortress.interpreter.evaluator.values.FValue;
import com.sun.fortress.interpreter.evaluator.values.Fcn;
import com.sun.fortress.nodes.ASTNode;
import com.sun.fortress.nodes.Applicable;
import com.sun.fortress.nodes.Do;
import com.sun.fortress.nodes.Expr;
import com.sun.fortress.nodes.FnExpr;
import com.sun.fortress.nodes_util.NodeUtil;
import com.sun.fortress.nodes_util.Span;
import com.sun.fortress.useful.Visitor2;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.regex.Pattern;

/**
 * The debugger of Fortress: runs a program with the interpreter and speaks the Debug Adapter Protocol on its standard
 * input and output. Copies of Evaluator, FunctionClosure and MethodClosure call it: `statement`
 * before each statement, `enter` and `leave` around each call. What the program prints goes to the Debug Console.
 */
public final class PollisDebugger {

    /** A call in progress of a function of the program: the libraries of Fortress have none. */
    public static final class Frame {
        final String name;
        /** How many functions with a name are being called: the body of a loop, a function without one, does not count. */
        final int depth;
        String file;
        int line;
        int column;
        Environment environment;

        Frame(String name, int depth) {
            this.name = name;
            this.depth = depth;
        }
    }

    /** The calls in progress of a thread, and where its last statement was. */
    private static final class Calls {
        final List<Frame> frames = new ArrayList<>();
        Frame lastFrame;
        int lastLine;
        int lastColumn;

        Frame top() {
            return frames.isEmpty() ? null : frames.get(frames.size() - 1);
        }
    }

    private enum Going { ON, INTO, OVER, OUT }

    private static final ThreadLocal<Calls> calls = ThreadLocal.withInitial(Calls::new);

    private static OutputStream protocol;
    private static int sequence;
    private static String libraries;
    private static String program;

    /** The path of each file as Pollis writes it, by its canonical path; null for a file of the libraries. */
    private static final Map<String, String> files = new HashMap<>();
    private static final Map<String, Set<Integer>> breakpoints = new HashMap<>();

    private static volatile Going going = Going.ON;
    private static volatile int goingDepth;
    private static volatile boolean pauseAsked;
    private static volatile boolean ended;

    /** While the program is stopped: its calls, what its thread is asked to do, and what the variables shown refer to. */
    private static final Object oneStopAtATime = new Object();
    private static volatile Calls stopped;
    private static final LinkedBlockingQueue<Runnable> asked = new LinkedBlockingQueue<>();
    private static final List<Object> shown = new ArrayList<>();

    private PollisDebugger() { }

    // --- Called by the interpreter

    public static void statement(Expr expression, Environment environment) {
        if (program == null || expression == null) {
            return;
        }
        Span span = NodeUtil.getSpan(expression);
        String file = programFile(span.getFileName());
        if (file == null) {
            return;
        }
        Calls now = calls.get();
        Frame frame = now.top();
        if (frame == null) {
            frame = new Frame("component", 0);
            now.frames.add(frame);
        }
        int line = span.getBegin().getLine();
        int column = span.getBegin().column();
        // The rest of a line that has stopped, or passed, already
        boolean sameLine = frame == now.lastFrame && line == now.lastLine && column > now.lastColumn && file.equals(frame.file);
        frame.file = file;
        frame.line = line;
        frame.column = column;
        frame.environment = environment;
        now.lastFrame = frame;
        now.lastLine = line;
        now.lastColumn = column;
        if (sameLine) {
            return;
        }
        if (hasBreakpoint(file, line)) {
            stop("breakpoint", now);
        } else if (pauseAsked) {
            stop("pause", now);
        } else if (going == Going.INTO || going == Going.OVER && frame.depth <= goingDepth || going == Going.OUT && frame.depth < goingDepth) {
            stop("step", now);
        }
    }

    public static Frame enter(Object function, Expr body, Environment environment) {
        if (program == null || !(function instanceof ASTNode)) {
            return null;
        }
        Span span = NodeUtil.getSpan((ASTNode) function);
        String file = programFile(span.getFileName());
        if (file == null) {
            return null;
        }
        Calls now = calls.get();
        Frame caller = now.top();
        boolean named = !(function instanceof FnExpr);
        int depth = caller == null ? 0 : caller.depth;
        Frame frame = new Frame(named ? NodeUtil.getName((Applicable) function).stringName() : "loop or function without a name", named ? depth + 1 : depth);
        frame.file = file;
        frame.line = span.getBegin().getLine();
        frame.column = span.getBegin().column();
        frame.environment = environment;
        now.frames.add(frame);
        if (named && hasBreakpoint(file, frame.line)) {
            now.lastFrame = frame;
            now.lastLine = frame.line;
            now.lastColumn = frame.column;
            stop("breakpoint", now);
        }
        if (!(body instanceof Do)) {
            statement(body, environment);
        }
        return frame;
    }

    public static void leave(Frame frame) {
        if (frame != null) {
            List<Frame> frames = calls.get().frames;
            while (!frames.isEmpty() && frames.remove(frames.size() - 1) != frame) {
                // the calls inside it that an exception ended
            }
        }
    }

    /** The path of a file of the program, as Pollis writes it, or null for one of the libraries of Fortress. */
    private static String programFile(String name) {
        synchronized (files) {
            if (!files.containsKey(name)) {
                String path = canonical(name);
                String known = files.get(path);
                files.put(name, known != null ? known : path.startsWith(libraries) || !new File(path).isFile() ? null : path);
            }
            return files.get(name);
        }
    }

    private static String canonical(String path) {
        try {
            return new File(path).getCanonicalPath();
        } catch (IOException e) {
            return path;
        }
    }

    private static boolean hasBreakpoint(String file, int line) {
        synchronized (breakpoints) {
            Set<Integer> lines = breakpoints.get(file);
            return lines != null && lines.contains(line);
        }
    }

    /** Stops the program here until Pollis says how to go on; meanwhile its thread reads its variables when asked to. */
    private static void stop(String reason, Calls now) {
        synchronized (oneStopAtATime) {
            if (ended) {
                return;
            }
            pauseAsked = false;
            going = null;
            shown.clear();
            asked.clear();
            stopped = now;
            System.out.flush();
            event("stopped", map("reason", reason, "threadId", 1, "allThreadsStopped", true));
            while (going == null) {
                try {
                    asked.take().run();
                } catch (InterruptedException e) {
                    going = Going.ON;
                }
            }
            stopped = null;
        }
    }

    private static void goOn(Going how) {
        asked.add(() -> {
            Frame top = stopped.top();
            goingDepth = top == null ? 0 : top.depth;
            going = how;
        });
    }

    // --- What Pollis asks

    public static void main(String[] args) throws IOException {
        InputStream in = new BufferedInputStream(System.in);
        protocol = System.out;
        libraries = canonical(System.getenv("FORTRESS_HOME")) + File.separator;
        System.setIn(InputStream.nullInputStream());
        System.setOut(new PrintStream(new Printed("stdout"), true, "UTF-8"));
        System.setErr(new PrintStream(new Printed("stderr"), true, "UTF-8"));
        Runtime.getRuntime().addShutdownHook(new Thread(() -> end(1)));
        while (true) {
            String message = read(in);
            if (message == null) {
                Runtime.getRuntime().halt(0);
            }
            Map<?, ?> request = (Map<?, ?>) new Json(message).value();
            try {
                answer(request, text(request.get("command")), request.get("arguments") instanceof Map ? (Map<?, ?>) request.get("arguments") : Collections.emptyMap());
            } catch (RuntimeException | IOException e) {
                send(map("type", "response", "request_seq", request.get("seq"), "command", request.get("command"), "success", false, "message", String.valueOf(e.getMessage())));
            }
        }
    }

    private static void answer(Map<?, ?> request, String command, Map<?, ?> arguments) throws IOException {
        switch (command) {
            case "initialize":
                respond(request, map("supportsConfigurationDoneRequest", true, "supportsEvaluateForHovers", true, "supportsTerminateRequest", true));
                break;
            case "launch":
                String path = text(arguments.get("program"));
                if (new String(Files.readAllBytes(new File(path).toPath()), StandardCharsets.UTF_8).contains("\"/dev/stdin\"")) {
                    throw new IOException("This program reads the keyboard, which it cannot do in the debugger. Run it in Step 3 of Compose > Historical Languages > Fortress.");
                }
                known(path);
                going = Boolean.TRUE.equals(arguments.get("stopOnEntry")) ? Going.INTO : Going.ON;
                program = path;
                respond(request, null);
                event("initialized", null);
                break;
            case "setBreakpoints":
                respond(request, map("breakpoints", setBreakpoints(arguments)));
                break;
            case "configurationDone":
                respond(request, null);
                new Thread(null, PollisDebugger::run, "Fortress", 256L << 20).start();
                break;
            case "threads":
                respond(request, map("threads", list(map("id", 1, "name", "Fortress"))));
                break;
            case "stackTrace":
                whenStopped(request, () -> stack(arguments));
                break;
            case "scopes":
                whenStopped(request, () -> {
                    List<Frame> frames = stopped.frames;
                    Frame frame = frames.get(((Number) arguments.get("frameId")).intValue() - 1);
                    if (locals(frame.environment).isEmpty()) {
                        return map("scopes", list(map("name", "No variables yet: Step Over (F10) runs this line", "variablesReference", 0, "expensive", false)));
                    }
                    return map("scopes", list(map("name", "Variables", "presentationHint", "locals", "variablesReference", reference(frame), "expensive", false)));
                });
                break;
            case "variables":
                whenStopped(request, () -> map("variables", variables(arguments)));
                break;
            case "evaluate":
                whenStopped(request, () -> {
                    Number frameId = (Number) arguments.get("frameId");
                    Frame frame = frameId == null ? stopped.top() : stopped.frames.get(frameId.intValue() - 1);
                    String name = text(arguments.get("expression")).trim();
                    Object value = locals(frame.environment).get(name);
                    if (value == null) {
                        throw new IllegalArgumentException("There is no variable " + name + " here: type the name of one of the variables shown.");
                    }
                    Map<String, Object> variable = variable(name, value);
                    variable.put("result", variable.get("value"));
                    return variable;
                });
                break;
            case "continue":
                respond(request, map("allThreadsContinued", true));
                goOn(Going.ON);
                break;
            case "next":
                respond(request, null);
                goOn(Going.OVER);
                break;
            case "stepIn":
                respond(request, null);
                goOn(Going.INTO);
                break;
            case "stepOut":
                respond(request, null);
                goOn(Going.OUT);
                break;
            case "pause":
                pauseAsked = true;
                respond(request, null);
                break;
            case "terminate":
            case "disconnect":
                respond(request, null);
                end(0);
                Runtime.getRuntime().halt(0);
                break;
            default:
                respond(request, null);
        }
    }

    private static void run() {
        int code = 0;
        try {
            com.sun.fortress.Shell.main(new String[]{"walk", program});
        } catch (Throwable e) {
            System.err.println(e.getMessage());
            code = 1;
        }
        end(code);
    }

    private static synchronized void end(int code) {
        if (!ended) {
            System.out.flush();
            System.err.flush();
            ended = true;
            event("exited", map("exitCode", code));
            event("terminated", null);
        }
    }

    private interface Reading {
        Object read();
    }

    /** Answers with what `reading` gives, read by the thread of the program, whose variables may belong to a transaction. */
    private static void whenStopped(Map<?, ?> request, Reading reading) {
        if (stopped == null) {
            throw new IllegalStateException("The program is running.");
        }
        asked.add(() -> {
            try {
                respond(request, reading.read());
            } catch (RuntimeException e) {
                send(map("type", "response", "request_seq", request.get("seq"), "command", request.get("command"), "success", false, "message", String.valueOf(e.getMessage())));
            }
        });
    }

    /** The calls in progress, the last first: those Pollis asks for, as it reads a long list in parts. */
    private static Object stack(Map<?, ?> arguments) {
        List<Object> frames = new ArrayList<>();
        int start = arguments.get("startFrame") == null ? 0 : ((Number) arguments.get("startFrame")).intValue();
        int levels = arguments.get("levels") == null ? 0 : ((Number) arguments.get("levels")).intValue();
        int total = stopped.frames.size();
        int end = levels == 0 ? total : Math.min(total, start + levels);
        for (int i = total - 1 - start; i >= total - end; i--) {
            Frame frame = stopped.frames.get(i);
            frames.add(map("id", i + 1, "name", frame.name, "line", frame.line, "column", frame.column, "source", map("name", new File(frame.file).getName(), "path", frame.file)));
        }
        return map("stackFrames", frames, "totalFrames", total);
    }

    private static String known(String path) {
        synchronized (files) {
            files.put(canonical(path), path);
            files.put(path, path);
        }
        return path;
    }

    /** What a line holds when no statement starts on it: a breakpoint there moves to the next line that has one. */
    private static final Pattern NO_STATEMENT = Pattern.compile("\\s*((end|else|then|do|also|catch|finally|[\\])}]|(component|api|import|export)\\b.*)\\s*)*");

    private static List<Object> setBreakpoints(Map<?, ?> arguments) throws IOException {
        String file = known(text(((Map<?, ?>) arguments.get("source")).get("path")));
        String[] lines = withoutComments(new String(Files.readAllBytes(new File(file).toPath()), StandardCharsets.UTF_8)).split("\r?\n", -1);
        Set<Integer> set = new HashSet<>();
        List<Object> answers = new ArrayList<>();
        if (arguments.get("breakpoints") instanceof List) {
            for (Object breakpoint : (List<?>) arguments.get("breakpoints")) {
                int line = ((Number) ((Map<?, ?>) breakpoint).get("line")).intValue();
                while (line <= lines.length && NO_STATEMENT.matcher(lines[line - 1]).matches()) {
                    line++;
                }
                boolean found = line <= lines.length;
                if (found) {
                    set.add(line);
                }
                answers.add(found ? map("verified", true, "line", line) : map("verified", false, "message", "No statement starts on this line or after it."));
            }
        }
        synchronized (breakpoints) {
            breakpoints.put(file, set);
        }
        return answers;
    }

    /** The program with its comments blank, those inside others too, and each line where it was. */
    private static String withoutComments(String source) {
        StringBuilder code = new StringBuilder();
        int depth = 0;
        boolean text = false;
        for (int i = 0; i < source.length(); i++) {
            char c = source.charAt(i);
            if (depth == 0 && c == '"' && (i == 0 || source.charAt(i - 1) != '\\')) {
                text = !text;
            }
            if (!text && source.startsWith("(*)", i)) {
                while (i < source.length() && source.charAt(i) != '\n') {
                    i++;
                }
                code.append('\n');
            } else if (!text && source.startsWith("(*", i)) {
                depth++;
                i++;
            } else if (depth > 0 && source.startsWith("*)", i)) {
                depth--;
                i++;
            } else if (depth == 0 || c == '\n') {
                code.append(c);
            }
        }
        return code.toString();
    }

    // --- Variables

    private static int reference(Object of) {
        shown.add(of);
        return shown.size();
    }

    /** The variables that can be seen from `environment`, by name: neither functions nor what the interpreter adds. */
    private static Map<String, Object> locals(Environment environment) {
        Map<String, Object> found = new TreeMap<>();
        Visitor2<String, FValue> values = new Visitor2<String, FValue>() {
            public void visit(String name, FValue value) {
                // The interpreter writes a dollar sign before self and before the name of a field
                String written = name.startsWith("$") ? name.substring(1) : name;
                if (!(value instanceof Fcn) && !name.equals("$parent") && written.matches("[\\p{L}_][\\p{L}\\p{N}_']*")) {
                    found.put(written, value);
                }
            }
        };
        Visitor2<String, Number> numbers = new Visitor2<String, Number>() {
            public void visit(String name, Number value) {
                found.putIfAbsent(name, value);
            }
        };
        if (environment != null) {
            environment.visit(null, numbers, numbers, values, null);
        }
        return found;
    }

    private static List<Object> variables(Map<?, ?> arguments) {
        Object of = shown.get(((Number) arguments.get("variablesReference")).intValue() - 1);
        List<Object> variables = new ArrayList<>();
        if (of instanceof Frame || of instanceof FObject) {
            Map<String, Object> named = locals(of instanceof Frame ? ((Frame) of).environment : ((FObject) of).getSelfEnv());
            for (Map.Entry<String, Object> each : named.entrySet()) {
                if (of instanceof Frame || !each.getKey().equals("self")) {
                    variables.add(variable(each.getKey(), each.getValue()));
                }
            }
        } else if (of instanceof Object[]) {
            Object[] elements = (Object[]) of;
            int start = arguments.get("start") == null ? 0 : ((Number) arguments.get("start")).intValue();
            int count = arguments.get("count") == null || ((Number) arguments.get("count")).intValue() == 0 ? elements.length : ((Number) arguments.get("count")).intValue();
            for (int i = start; i < Math.min(elements.length, start + count); i++) {
                variables.add(variable("[" + i + "]", elements[i]));
            }
        }
        return variables;
    }

    private static Map<String, Object> variable(String name, Object held) {
        if (!(held instanceof FValue)) {
            return map("name", name, "value", held == null ? "no value yet" : held.toString(), "type", held instanceof Double ? "RR64" : held == null ? "" : "nat", "variablesReference", 0);
        }
        FValue value;
        try {
            value = ((FValue) held).getValue();
        } catch (RuntimeException e) {
            value = null;
        }
        if (value == null) {
            return map("name", name, "value", "no value yet", "variablesReference", 0);
        }
        String type;
        try {
            type = String.valueOf(value.type());
        } catch (RuntimeException e) {
            type = "";
        }
        Object[] elements = value instanceof FTuple ? ((FTuple) value).getVals().toArray() : elements(value);
        if (elements != null) {
            return map("name", name, "value", value instanceof FTuple ? value.getString() : elements.length + " elements", "type", type, "variablesReference", elements.length == 0 ? 0 : reference(elements), "indexedVariables", elements.length);
        }
        if (value instanceof FObject) {
            boolean fields = !locals(((FObject) value).getSelfEnv()).keySet().stream().allMatch(field -> field.equals("self"));
            return map("name", name, "value", value.getString(), "type", type, "variablesReference", fields ? reference(value) : 0);
        }
        return map("name", name, "value", value instanceof FString ? "\"" + value.getString() + "\"" : value.getString(), "type", type, "variablesReference", 0);
    }

    /** The elements of an array of Fortress, which its libraries keep in a field of a native object. */
    private static Object[] elements(FValue value) {
        for (Class<?> c = value.getClass(); c != null; c = c.getSuperclass()) {
            try {
                java.lang.reflect.Field field = c.getDeclaredField(c == AtomicArray.class ? "array" : "contents");
                field.setAccessible(true);
                Object contents = field.get(value);
                if (contents instanceof Object[]) {
                    return (Object[]) contents;
                }
                if (contents instanceof double[]) {
                    double[] numbers = (double[]) contents;
                    Object[] elements = new Object[numbers.length];
                    for (int i = 0; i < numbers.length; i++) {
                        elements[i] = numbers[i];
                    }
                    return elements;
                }
            } catch (NoSuchFieldException | IllegalAccessException e) {
                // not in this class
            }
        }
        return null;
    }

    // --- The protocol

    /** What the program prints, sent to the Debug Console a line at a time, without the interpreter's own Java calls. */
    private static final class Printed extends OutputStream {
        private final String category;
        private final ByteArrayOutputStream line = new ByteArrayOutputStream();

        Printed(String category) {
            this.category = category;
        }

        @Override
        public synchronized void write(int b) {
            line.write(b);
            if (b == '\n') {
                sendLine();
            }
        }

        /** Sends what is left of a line only when the program stops or ends: println flushes in the middle of one. */
        synchronized void sendLine() {
            String text = new String(line.toByteArray(), StandardCharsets.UTF_8);
            line.reset();
            boolean ofJava = category.equals("stderr") && (text.startsWith("\tat ") || text.startsWith("java.lang.Throwable") || text.startsWith("Turn on \"-debug"));
            if (!text.isEmpty() && !ofJava) {
                event("output", map("category", category, "output", text));
            }
        }

        @Override
        public synchronized void flush() {
            if (stopped != null || ended || Thread.currentThread().getStackTrace()[2].getClassName().equals(PollisDebugger.class.getName())) {
                sendLine();
            }
        }
    }

    private static void respond(Map<?, ?> request, Object body) {
        Map<String, Object> response = map("type", "response", "request_seq", request.get("seq"), "command", request.get("command"), "success", true);
        if (body != null) {
            response.put("body", body);
        }
        send(response);
    }

    private static void event(String name, Object body) {
        Map<String, Object> event = map("type", "event", "event", name);
        if (body != null) {
            event.put("body", body);
        }
        send(event);
    }

    private static void send(Map<String, Object> message) {
        synchronized (files) {
            message.put("seq", ++sequence);
            byte[] bytes = Json.write(message).getBytes(StandardCharsets.UTF_8);
            try {
                protocol.write(("Content-Length: " + bytes.length + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                protocol.write(bytes);
                protocol.flush();
            } catch (IOException e) {
                Runtime.getRuntime().halt(1); // Pollis is gone
            }
        }
    }

    private static String read(InputStream in) throws IOException {
        int length = -1;
        while (true) {
            StringBuilder header = new StringBuilder();
            int c;
            while ((c = in.read()) != '\n') {
                if (c < 0) {
                    return null;
                }
                header.append((char) c);
            }
            String line = header.toString().trim();
            if (line.isEmpty()) {
                return new String(in.readNBytes(length), StandardCharsets.UTF_8);
            }
            if (line.startsWith("Content-Length:")) {
                length = Integer.parseInt(line.substring(15).trim());
            }
        }
    }

    private static String text(Object value) {
        return value == null ? "" : value.toString();
    }

    private static List<Object> list(Object... values) {
        List<Object> list = new ArrayList<>();
        Collections.addAll(list, values);
        return list;
    }

    private static Map<String, Object> map(Object... namesAndValues) {
        Map<String, Object> map = new LinkedHashMap<>();
        for (int i = 0; i < namesAndValues.length; i += 2) {
            map.put((String) namesAndValues[i], namesAndValues[i + 1]);
        }
        return map;
    }

    /** Reads and writes JSON: Fortress brings no library for it. */
    private static final class Json {
        private final String source;
        private int at;

        Json(String source) {
            this.source = source;
        }

        private char next() {
            while (Character.isWhitespace(source.charAt(at))) {
                at++;
            }
            return source.charAt(at);
        }

        Object value() {
            char c = next();
            if (c == '{') {
                Map<String, Object> map = new LinkedHashMap<>();
                at++;
                while (next() != '}') {
                    String name = string();
                    next();
                    at++; // the colon
                    map.put(name, value());
                    if (next() == ',') {
                        at++;
                    }
                }
                at++;
                return map;
            }
            if (c == '[') {
                List<Object> list = new ArrayList<>();
                at++;
                while (next() != ']') {
                    list.add(value());
                    if (next() == ',') {
                        at++;
                    }
                }
                at++;
                return list;
            }
            if (c == '"') {
                return string();
            }
            int start = at;
            while (at < source.length() && ",]}".indexOf(source.charAt(at)) < 0 && !Character.isWhitespace(source.charAt(at))) {
                at++;
            }
            String word = source.substring(start, at);
            return word.equals("true") ? Boolean.TRUE : word.equals("false") ? Boolean.FALSE : word.equals("null") ? null : (Object) Double.valueOf(word);
        }

        private String string() {
            StringBuilder text = new StringBuilder();
            next();
            at++;
            while (source.charAt(at) != '"') {
                char c = source.charAt(at++);
                if (c == '\\') {
                    c = source.charAt(at++);
                    if (c == 'u') {
                        c = (char) Integer.parseInt(source.substring(at, at + 4), 16);
                        at += 4;
                    } else {
                        int escape = "nrtbf".indexOf(c);
                        c = escape < 0 ? c : "\n\r\t\b\f".charAt(escape);
                    }
                }
                text.append(c);
            }
            at++;
            return text.toString();
        }

        static String write(Object value) {
            if (value instanceof Map) {
                List<String> parts = new ArrayList<>();
                for (Map.Entry<?, ?> entry : ((Map<?, ?>) value).entrySet()) {
                    parts.add(write(entry.getKey()) + ":" + write(entry.getValue()));
                }
                return "{" + String.join(",", parts) + "}";
            }
            if (value instanceof List) {
                List<String> parts = new ArrayList<>();
                for (Object each : (List<?>) value) {
                    parts.add(write(each));
                }
                return "[" + String.join(",", parts) + "]";
            }
            if (value instanceof Double && ((Double) value) == Math.rint((Double) value)) {
                return String.valueOf(((Double) value).longValue());
            }
            if (value == null || value instanceof Number || value instanceof Boolean) {
                return String.valueOf(value);
            }
            StringBuilder text = new StringBuilder("\"");
            for (char c : value.toString().toCharArray()) {
                if (c == '"' || c == '\\') {
                    text.append('\\').append(c);
                } else if (c < ' ') {
                    text.append(String.format("\\u%04x", (int) c));
                } else {
                    text.append(c);
                }
            }
            return text.append('"').toString();
        }
    }
}
