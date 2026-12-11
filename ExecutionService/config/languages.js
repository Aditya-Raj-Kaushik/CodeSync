export const languages = {
    c: {
        image: "gcc:14",
        extensions: [".c"],
        command: `
            gcc -std=c17 -O0 "$@" -o /tmp/program &&
            /tmp/program
        `,
        compiled: true
    },

    cpp: {
        image: "gcc:14",
        extensions: [".cpp", ".cc", ".cxx"],
        command: `
            g++ -std=c++20 -O0 "$@" -o /tmp/program &&
            /tmp/program
        `,
        compiled: true
    },

    java: {
        image: "eclipse-temurin:21-jdk",
        extensions: [".java"],
        command: `
            main="$1"
            shift
            mkdir -p /tmp/classes &&
            javac -J-Xmx128m -d /tmp/classes "$@" &&
            java -Xmx128m -cp /tmp/classes "$main"
        `,
        compiled: true
    },

    python: {
        image: "python:3.12-slim",
        extensions: [".py"],
        command: ["python", "-B", "-u"],
        compiled: false
    },

    javascript: {
        image: "node:22-slim",
        extensions: [".js", ".mjs", ".cjs"],
        command: ["node", "--max-old-space-size=128"],
        compiled: false
    }
}