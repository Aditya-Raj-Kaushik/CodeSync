export const languageMap = {
    js: "javascript",
    jsx: "javascript",
    ts: "typescript",
    tsx: "typescript",
    py: "python",
    java: "java",
    cpp: "cpp",
    cc: "cpp",
    hpp: "cpp",
    c: "c",
    h: "c",
    cs: "csharp",
    go: "go",
    rs: "rust",
    html: "html",
    css: "css",
    scss: "scss",
    sql: "sql",
    json: "json",
    xml: "xml",
    md: "markdown",
    yaml: "yaml",
    yml: "yaml",
    sh: "shell",
    ps1: "powershell",
    php: "php",
    rb: "ruby",
    kt: "kotlin",
    swift: "swift",
    txt: "plaintext"
}

export const getLanguage = (filename) => {
    const extension = filename
        .split(".")
        .pop()
        .toLowerCase()

    return languageMap[extension] || "plaintext"
}