/**
 * @file PowerShell reference dataset (Windows PowerShell 5.1 & PowerShell 7+):
 * static entries grouped into 8 functional subcategories for browsing, search and copy only.
 *
 * PowerShell 常用命令参考数据（兼容 Windows PowerShell 5.1 与 PowerShell 7+）：
 * 按 8 大功能场景分类组织，仅供浏览、检索与复制，绝不执行命令。
 */
import type { CommandEntry, CommandSubcategory } from "./types";

/**
 * Functional subcategories within the PowerShell command group.
 *
 * PowerShell 分组内的 8 大功能类别，顺序决定页面展示与筛选次序。
 */
export const powershellSubcategories: readonly CommandSubcategory[] = [
  {
    id: "ps-files",
    name: {
      en: "Files & Directories",
      zh: "文件与目录操作",
    },
  },
  {
    id: "ps-text",
    name: {
      en: "Text, Search & Encoding",
      zh: "文本读取、搜索与编码",
    },
  },
  {
    id: "ps-pipeline",
    name: {
      en: "Pipeline, Filtering & Formatting",
      zh: "管道、对象筛选与格式化",
    },
  },
  {
    id: "ps-process-service",
    name: {
      en: "Processes & Services",
      zh: "进程与系统服务管理",
    },
  },
  {
    id: "ps-network",
    name: {
      en: "Networking & HTTP",
      zh: "网络诊断与 HTTP 请求",
    },
  },
  {
    id: "ps-system",
    name: {
      en: "System, Env & History",
      zh: "系统信息、环境变量与历史",
    },
  },
  {
    id: "ps-archive",
    name: {
      en: "Archive & Checksum",
      zh: "压缩归档与哈希校验",
    },
  },
  {
    id: "ps-policy-help",
    name: {
      en: "Execution Policy, Modules & Help",
      zh: "脚本执行策略、模块与帮助",
    },
  },
] as const;

/**
 * Built-in PowerShell commands spanning 8 functional categories.
 *
 * 覆盖 8 大功能场景的内置 PowerShell 常用命令集。
 */
export const powershellCommands: CommandEntry[] = [
  // =========================================================================
  // 1. Files & Directories (文件与目录操作) — 11 entries
  // =========================================================================
  {
    id: "ps-list-all-items",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "List all files and directories (including hidden)",
      zh: "列出所有文件与文件夹（含隐藏项）",
    },
    command: "Get-ChildItem -Path . -Force",
    description: {
      en: "List all files and folders in the current directory, including hidden and system items (aliases: ls, dir, gci).",
      zh: "列出当前目录所有文件与文件夹（含隐藏项；别名 ls / dir / gci）。",
    },
    keywords: [
      "powershell",
      "Get-ChildItem",
      "ls",
      "dir",
      "gci",
      "hidden",
      "files",
      "list",
      "列出文件",
      "隐藏文件",
      "目录",
    ],
    tags: ["ls", "dir", "gci", "files", "目录", "文件", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-Path",
        description: {
          en: "Target directory path to inspect.",
          zh: "要列出内容的目标目录路径。",
        },
      },
      {
        name: "-Force",
        description: {
          en: "Include hidden and system items.",
          zh: "包含隐藏文件与系统项。",
        },
      },
    ],
    examples: [
      {
        command: "Get-ChildItem -Path . -Force",
        description: {
          en: "Show all visible and hidden items in the current directory.",
          zh: "列出当前目录中的全部可见与隐藏项。",
        },
      },
    ],
  },
  {
    id: "ps-find-files-recurse",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Recursively find files by extension",
      zh: "递归查找指定后缀文件",
    },
    command: 'Get-ChildItem -Recurse -Filter "*.log"',
    description: {
      en: "Recursively search subdirectories for files matching a wildcard filter such as *.log (similar to find).",
      zh: "递归查找当前目录及子目录下指定后缀的文件（类似 Linux find）。",
    },
    keywords: [
      "powershell",
      "Get-ChildItem",
      "Recurse",
      "Filter",
      "find",
      "search",
      "log",
      "递归查找",
      "搜索文件",
      "后缀",
    ],
    tags: ["find", "gci", "search", "files", "查找", "递归", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-Recurse",
        description: {
          en: "Traverse all child subdirectories.",
          zh: "递归遍历所有子目录。",
        },
      },
      {
        name: "-Filter",
        description: {
          en: "Provider-level wildcard filter applied during enumeration.",
          zh: "在文件系统层生效的通配符过滤条件，性能高于 Where-Object。",
        },
      },
    ],
    examples: [
      {
        command: 'Get-ChildItem -Path ".\\logs" -Recurse -Filter "*.log"',
        description: {
          en: "Find all .log files under the logs directory.",
          zh: "在 logs 目录及其子目录中查找所有 .log 文件。",
        },
      },
    ],
  },
  {
    id: "ps-set-location",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Change working directory",
      zh: "切换当前工作目录",
    },
    command: "Set-Location C:\\Projects",
    description: {
      en: "Switch the current working directory to the specified path (aliases: cd, sl, chdir).",
      zh: "切换当前工作目录至指定路径（别名 cd / sl）。",
    },
    keywords: [
      "powershell",
      "Set-Location",
      "cd",
      "sl",
      "chdir",
      "directory",
      "切换目录",
      "进入目录",
    ],
    tags: ["cd", "sl", "directory", "目录", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command: "Set-Location ..",
        description: {
          en: "Move up to the parent directory.",
          zh: "返回上一级父目录。",
        },
      },
    ],
  },
  {
    id: "ps-get-location",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Print current working directory",
      zh: "显示当前所在目录路径",
    },
    command: "Get-Location",
    description: {
      en: "Display the full path of the current working location (aliases: pwd, gl).",
      zh: "显示当前所在工作目录的完整路径（别名 pwd / gl）。",
    },
    keywords: [
      "powershell",
      "Get-Location",
      "pwd",
      "gl",
      "path",
      "当前目录",
      "路径",
    ],
    tags: ["pwd", "gl", "path", "路径", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-new-directory",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Create directory",
      zh: "创建目录",
    },
    command: 'New-Item -ItemType Directory -Path ".\\logs" -Force',
    description: {
      en: "Create a directory and any missing parent folders without failing if it already exists (alias: mkdir).",
      zh: "创建目录（含缺失父级，已存在不报错；别名 mkdir）。",
    },
    keywords: [
      "powershell",
      "New-Item",
      "mkdir",
      "md",
      "Directory",
      "folder",
      "创建目录",
      "新建文件夹",
    ],
    tags: ["mkdir", "directory", "新建", "目录", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-ItemType",
        description: {
          en: "Specify Directory to create a folder.",
          zh: "指定为 Directory 以创建目录。",
        },
      },
      {
        name: "-Force",
        description: {
          en: "Create missing parent directories and avoid errors if the folder exists.",
          zh: "自动创建父目录且目标已存在时不报错。",
        },
      },
    ],
  },
  {
    id: "ps-new-file",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Create empty file",
      zh: "创建空文件",
    },
    command: 'New-Item -ItemType File -Path ".\\app.env" -Force',
    description: {
      en: "Create an empty file or overwrite an existing file when -Force is specified (similar to touch).",
      zh: "创建空文件（加 -Force 时覆盖已有文件；类似 Linux touch）。",
    },
    keywords: [
      "powershell",
      "New-Item",
      "ni",
      "touch",
      "File",
      "create",
      "创建文件",
      "空文件",
    ],
    tags: ["touch", "ni", "file", "新建", "文件", "caution"],
    platforms: ["windows", "linux", "macos"],
    risk: "caution",
    warning: {
      en: "Using -Force overwrites an existing file with empty content.",
      zh: "使用 -Force 会将已有同名文件清空并覆盖，执行前请确认目标路径。",
    },
    parameters: [
      {
        name: "-ItemType",
        description: {
          en: "Specify File to create a regular file.",
          zh: "指定为 File 以创建普通文件。",
        },
      },
      {
        name: "-Force",
        description: {
          en: "Overwrite the file if it already exists and create missing parent directories.",
          zh: "目标已存在时覆盖创建，并自动补建父目录。",
        },
      },
    ],
  },
  {
    id: "ps-copy-item",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Copy files or directories recursively",
      zh: "递归复制文件或目录",
    },
    command: 'Copy-Item -Path ".\\src" -Destination ".\\dist" -Recurse -Force',
    description: {
      en: "Recursively copy a file or directory to a destination, overwriting existing files with -Force (aliases: cp, copy, cpi).",
      zh: "递归复制文件或目录至目标路径，加 -Force 覆盖已有文件（别名 cp / copy）。",
    },
    keywords: [
      "powershell",
      "Copy-Item",
      "cp",
      "copy",
      "cpi",
      "Recurse",
      "复制",
      "拷贝",
    ],
    tags: ["cp", "copy", "files", "复制", "caution"],
    platforms: ["windows", "linux", "macos"],
    risk: "caution",
    warning: {
      en: "With -Force, existing files in the destination directory are overwritten without confirmation.",
      zh: "使用 -Force 会直接覆盖目标目录中已有的同名文件。",
    },
    parameters: [
      {
        name: "-Recurse",
        description: {
          en: "Copy all child items and subdirectories.",
          zh: "递归复制全部子文件与子目录。",
        },
      },
      {
        name: "-Force",
        description: {
          en: "Overwrite read-only or existing destination files.",
          zh: "强制覆盖目标路径中已存在或只读的文件。",
        },
      },
    ],
  },
  {
    id: "ps-move-item",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Move or rename file or directory",
      zh: "移动或重命名文件/目录",
    },
    command: 'Move-Item -Path ".\\old.txt" -Destination ".\\new.txt"',
    description: {
      en: "Move a file or directory to a new path, or rename it within the same directory (aliases: mv, move, mi).",
      zh: "移动文件或目录至新路径，或在同目录内重命名（别名 mv / move）。",
    },
    keywords: [
      "powershell",
      "Move-Item",
      "mv",
      "move",
      "mi",
      "rename",
      "移动",
      "重命名",
    ],
    tags: ["mv", "move", "files", "移动", "caution"],
    platforms: ["windows", "linux", "macos"],
    risk: "caution",
    warning: {
      en: "Verify the destination path so files are not relocated unexpectedly.",
      zh: "执行前请确认目标路径，避免文件被误移至其他目录。",
    },
  },
  {
    id: "ps-rename-item",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Rename a single file or folder",
      zh: "重命名单个文件或文件夹",
    },
    command: 'Rename-Item -Path ".\\a.txt" -NewName "b.txt"',
    description: {
      en: "Rename a single file or folder in place without moving it to another directory (aliases: ren, rni).",
      zh: "原地重命名单个文件或文件夹（别名 ren / rni）。",
    },
    keywords: [
      "powershell",
      "Rename-Item",
      "ren",
      "rni",
      "rename",
      "重命名",
      "改名",
    ],
    tags: ["ren", "rename", "files", "重命名", "caution"],
    platforms: ["windows", "linux", "macos"],
    risk: "caution",
    parameters: [
      {
        name: "-NewName",
        description: {
          en: "New file or folder name (name only, not a full path).",
          zh: "新的文件或文件夹名称（仅文件名，不含路径）。",
        },
      },
    ],
  },
  {
    id: "ps-remove-item-force",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Force delete file or directory recursively",
      zh: "强制递归删除文件或目录",
    },
    command: 'Remove-Item -Path ".\\temp" -Recurse -Force',
    description: {
      en: "Permanently delete a file or directory tree without Recycle Bin confirmation (aliases: rm, del, ri).",
      zh: "强制递归删除文件或目录，不经过回收站（别名 rm / del）。",
    },
    keywords: [
      "powershell",
      "Remove-Item",
      "rm",
      "del",
      "ri",
      "rm -rf",
      "delete",
      "删除",
      "强制删除",
    ],
    tags: ["rm", "del", "delete", "删除", "danger"],
    platforms: ["windows", "linux", "macos"],
    risk: "danger",
    warning: {
      en: "Permanently deletes the target directory and all nested files without sending them to the Recycle Bin. Verify -Path before running.",
      zh: "会永久删除目标目录及全部子文件，且不进入回收站。执行前务必仔细核对 -Path。",
    },
    parameters: [
      {
        name: "-Recurse",
        description: {
          en: "Delete all nested subdirectories and files.",
          zh: "递归删除全部子目录与文件。",
        },
      },
      {
        name: "-Force",
        description: {
          en: "Remove hidden and read-only items without prompting.",
          zh: "跳过确认并删除隐藏或只读项。",
        },
      },
    ],
  },
  {
    id: "ps-test-path",
    category: "powershell",
    subcategory: "ps-files",
    name: {
      en: "Check if file or directory exists",
      zh: "检查文件或目录是否存在",
    },
    command: 'Test-Path ".\\config.json"',
    description: {
      en: "Return True if the specified file or directory path exists, otherwise False.",
      zh: "检查指定文件或目录是否存在，返回布尔值 True 或 False。",
    },
    keywords: [
      "powershell",
      "Test-Path",
      "exists",
      "check",
      "判断存在",
      "检查路径",
      "文件存在",
    ],
    tags: ["exists", "path", "判断", "路径", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },

  // =========================================================================
  // 2. Text, Search & Encoding (文本读取、搜索与编码) — 6 entries
  // =========================================================================
  {
    id: "ps-tail-log",
    category: "powershell",
    subcategory: "ps-text",
    name: {
      en: "Follow last 50 lines of a log file",
      zh: "实时追踪文件末尾 50 行日志",
    },
    command: 'Get-Content -Path ".\\app.log" -Tail 50 -Wait',
    description: {
      en: "Read the last 50 lines of a file and stream new lines in real time (similar to Linux tail -f; aliases: cat, gc).",
      zh: "实时追踪文件末尾 50 行日志（类似 Linux tail -f；别名 cat / gc）。",
    },
    keywords: [
      "powershell",
      "Get-Content",
      "cat",
      "gc",
      "tail",
      "tail -f",
      "log",
      "watch",
      "日志",
      "实时追踪",
    ],
    tags: ["tail", "cat", "gc", "log", "日志", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-Tail",
        description: {
          en: "Number of lines to read from the end of the file.",
          zh: "从文件末尾读取的行数。",
        },
      },
      {
        name: "-Wait",
        description: {
          en: "Keep the file open and output newly appended lines until Ctrl+C.",
          zh: "保持监听并持续输出新增行，按 Ctrl+C 退出。",
        },
      },
    ],
  },
  {
    id: "ps-get-content-utf8",
    category: "powershell",
    subcategory: "ps-text",
    name: {
      en: "Read text file with UTF-8 encoding",
      zh: "按指定编码读取文本文件",
    },
    command: 'Get-Content -Path ".\\data.txt" -Encoding UTF8',
    description: {
      en: "Read file contents using explicit UTF-8 encoding to prevent garbled characters in Windows PowerShell 5.1 (aliases: cat, gc).",
      zh: "按指定 UTF-8 编码读取文件内容，避免 Windows PowerShell 5.1 中文乱码（别名 cat / gc）。",
    },
    keywords: [
      "powershell",
      "Get-Content",
      "cat",
      "gc",
      "Encoding",
      "UTF8",
      "read",
      "读取文件",
      "编码",
      "乱码",
    ],
    tags: ["cat", "utf8", "encoding", "编码", "读取", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-Encoding",
        description: {
          en: "Character encoding used to decode the file (e.g., UTF8).",
          zh: "读取文件时使用的字符编码（如 UTF8）。",
        },
      },
    ],
  },
  {
    id: "ps-set-content-utf8",
    category: "powershell",
    subcategory: "ps-text",
    name: {
      en: "Write or overwrite text file",
      zh: "写入或覆盖文本文件",
    },
    command: 'Set-Content -Path ".\\out.txt" -Value "Hello" -Encoding UTF8',
    description: {
      en: "Create or overwrite a text file with the given content using UTF-8 encoding (alias: sc).",
      zh: "使用指定编码写入或覆盖文本文件内容（别名 sc）。",
    },
    keywords: [
      "powershell",
      "Set-Content",
      "sc",
      "write",
      "UTF8",
      "Encoding",
      "写入文件",
      "覆盖",
      "编码",
    ],
    tags: ["write", "utf8", "encoding", "写入", "caution"],
    platforms: ["windows", "linux", "macos"],
    risk: "caution",
    warning: {
      en: "Replaces the entire contents of the target file if it already exists.",
      zh: "若目标文件已存在，会直接覆盖其全部原有内容。",
    },
  },
  {
    id: "ps-add-content",
    category: "powershell",
    subcategory: "ps-text",
    name: {
      en: "Append line to file",
      zh: "向文件末尾追加内容",
    },
    command: 'Add-Content -Path ".\\app.log" -Value "New line"',
    description: {
      en: "Append text to the end of an existing file without overwriting prior content (alias: ac).",
      zh: "向文件末尾追加一行内容而不覆盖原有内容（别名 ac）。",
    },
    keywords: [
      "powershell",
      "Add-Content",
      "ac",
      "append",
      "log",
      "追加内容",
      "写入",
    ],
    tags: ["append", "ac", "追加", "文本", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-select-string-grep",
    category: "powershell",
    subcategory: "ps-text",
    name: {
      en: "Search files by regex or keyword with context",
      zh: "在文件中搜索关键词并显示上下文",
    },
    command: 'Select-String -Path ".\\*.log" -Pattern "ERROR" -Context 2,2',
    description: {
      en: "Search files by regular expression or keyword and display 2 lines before and after each match (similar to grep; alias: sls).",
      zh: "在文件中按正则或关键词搜索并显示上下 2 行上下文（类似 grep；别名 sls）。",
    },
    keywords: [
      "powershell",
      "Select-String",
      "sls",
      "grep",
      "regex",
      "search",
      "Context",
      "搜索",
      "正则",
      "日志",
    ],
    tags: ["grep", "sls", "search", "regex", "搜索", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-Pattern",
        description: {
          en: "Regular expression pattern (use -SimpleMatch for literal text).",
          zh: "匹配的正则表达式（纯文本匹配可追加 -SimpleMatch）。",
        },
      },
      {
        name: "-Context",
        description: {
          en: "Number of lines to display before and after each match (before,after).",
          zh: "每个匹配项前后额外显示的上下文行数（前,后）。",
        },
      },
    ],
  },
  {
    id: "ps-compare-object-diff",
    category: "powershell",
    subcategory: "ps-text",
    name: {
      en: "Compare differences between two text files",
      zh: "对比两个文本文件差异",
    },
    command: "Compare-Object (Get-Content .\\a.txt) (Get-Content .\\b.txt)",
    description: {
      en: "Compare line-level differences between two text files (alias: diff).",
      zh: "对比两个文本文件的内容差异（别名 diff）。",
    },
    keywords: [
      "powershell",
      "Compare-Object",
      "diff",
      "compare",
      "对比",
      "差异",
      "文本比较",
    ],
    tags: ["diff", "compare", "对比", "差异", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },

  // =========================================================================
  // 3. Pipeline, Filtering & Formatting (管道、对象筛选与格式化) — 11 entries
  // =========================================================================
  {
    id: "ps-where-object",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Filter pipeline objects by condition",
      zh: "按条件筛选管道对象",
    },
    command: "Where-Object { $_.Length -gt 10MB }",
    description: {
      en: "Filter objects in the pipeline using a script block condition, e.g., files larger than 10MB (aliases: ?, where).",
      zh: "按条件筛选管道对象，例如筛选大于 10MB 的文件（别名 ? / where）。",
    },
    keywords: [
      "powershell",
      "Where-Object",
      "where",
      "filter",
      "pipeline",
      "条件筛选",
      "管道",
      "大文件",
    ],
    tags: ["where", "filter", "pipeline", "筛选", "管道", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command:
          "Get-ChildItem -Recurse -File | Where-Object { $_.Length -gt 10MB }",
        description: {
          en: "Find all files larger than 10MB under the current directory.",
          zh: "查找当前目录及子目录下大于 10MB 的文件。",
        },
      },
    ],
  },
  {
    id: "ps-select-object",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Select specific object properties",
      zh: "提取对象的指定属性列",
    },
    command: "Select-Object Name, Length, LastWriteTime",
    description: {
      en: "Project only the specified properties from pipeline objects (alias: select).",
      zh: "仅提取管道对象的指定属性列（别名 select）。",
    },
    keywords: [
      "powershell",
      "Select-Object",
      "select",
      "columns",
      "properties",
      "提取属性",
      "管道",
    ],
    tags: ["select", "pipeline", "属性", "筛选", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command: "Get-ChildItem | Select-Object Name, Length, LastWriteTime",
        description: {
          en: "Display only file name, size, and last modified time.",
          zh: "仅展示文件名称、大小与最后修改时间。",
        },
      },
    ],
  },
  {
    id: "ps-sort-top",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Sort descending and take top 10",
      zh: "按属性降序排列并取前 10 项",
    },
    command: "Sort-Object Length -Descending | Select-Object -First 10",
    description: {
      en: "Sort pipeline objects by a property in descending order and keep the top 10 items (alias: sort).",
      zh: "按指定属性降序排列并取前 10 项（别名 sort）。",
    },
    keywords: [
      "powershell",
      "Sort-Object",
      "sort",
      "Descending",
      "Select-Object",
      "First",
      "top",
      "排序",
      "前10",
    ],
    tags: ["sort", "top", "pipeline", "排序", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command:
          "Get-ChildItem -Recurse -File | Sort-Object Length -Descending | Select-Object -First 10",
        description: {
          en: "List the 10 largest files in the current tree.",
          zh: "列出当前目录树中体积最大的 10 个文件。",
        },
      },
    ],
  },
  {
    id: "ps-foreach-object",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Iterate over each pipeline object",
      zh: "遍历管道中的每个对象",
    },
    command: "ForEach-Object { $_.Name.ToUpper() }",
    description: {
      en: "Execute a script block for each incoming object in the pipeline (aliases: %, foreach).",
      zh: "遍历管道中的每个对象并执行指定操作（别名 % / foreach）。",
    },
    keywords: [
      "powershell",
      "ForEach-Object",
      "foreach",
      "loop",
      "map",
      "遍历",
      "循环",
      "管道",
    ],
    tags: ["foreach", "loop", "pipeline", "遍历", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command: "Get-ChildItem -File | ForEach-Object { $_.Name.ToUpper() }",
        description: {
          en: "Print every file name in uppercase.",
          zh: "将当前目录下的每个文件名转为大写输出。",
        },
      },
    ],
  },
  {
    id: "ps-measure-object",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Count and aggregate numeric properties",
      zh: "统计数量与汇总数值属性",
    },
    command: "Measure-Object -Property Length -Sum",
    description: {
      en: "Calculate count, sum, average, minimum, or maximum values across pipeline objects (alias: measure; similar to wc).",
      zh: "统计对象数量、求和、平均值或最大/最小值（别名 measure；类似 wc）。",
    },
    keywords: [
      "powershell",
      "Measure-Object",
      "measure",
      "sum",
      "count",
      "wc",
      "统计",
      "求和",
    ],
    tags: ["measure", "sum", "count", "统计", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command:
          "Get-ChildItem -Recurse -File | Measure-Object -Property Length -Sum",
        description: {
          en: "Calculate total file count and total size in bytes.",
          zh: "统计当前目录树中的文件总数及总字节大小。",
        },
      },
    ],
  },
  {
    id: "ps-group-object",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Group objects by property",
      zh: "按指定属性分组统计",
    },
    command: "Group-Object Extension",
    description: {
      en: "Group pipeline objects by a shared property value and count each group (alias: group).",
      zh: "按指定属性对结果进行分组并统计各组数量（别名 group）。",
    },
    keywords: [
      "powershell",
      "Group-Object",
      "group",
      "Extension",
      "分组",
      "统计",
    ],
    tags: ["group", "pipeline", "分组", "统计", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command:
          "Get-ChildItem -Recurse -File | Group-Object Extension -NoElement",
        description: {
          en: "Count how many files exist for each file extension.",
          zh: "按文件扩展名统计各类文件的数量。",
        },
      },
    ],
  },
  {
    id: "ps-format-table",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Format output as auto-sized table",
      zh: "以自适应表格格式化输出",
    },
    command: "Format-Table -AutoSize",
    description: {
      en: "Display pipeline output as a compact table with column widths adjusted to fit values (alias: ft).",
      zh: "以自适应列宽的表格形式输出管道结果（别名 ft）。",
    },
    keywords: [
      "powershell",
      "Format-Table",
      "ft",
      "AutoSize",
      "table",
      "表格输出",
      "格式化",
    ],
    tags: ["ft", "table", "format", "表格", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command:
          "Get-Service | Select-Object -First 10 | Format-Table -AutoSize",
        description: {
          en: "Render the first 10 services in a tightly fitted table.",
          zh: "以自适应列宽表格展示前 10 个系统服务。",
        },
      },
    ],
  },
  {
    id: "ps-format-list",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Format output as full property list",
      zh: "以完整属性列表格式化输出",
    },
    command: "Format-List *",
    description: {
      en: "Display all properties of each pipeline object as a vertical key-value list (alias: fl).",
      zh: "以键值对列表展开显示对象的全部属性（别名 fl）。",
    },
    keywords: [
      "powershell",
      "Format-List",
      "fl",
      "properties",
      "list",
      "属性列表",
      "格式化",
    ],
    tags: ["fl", "list", "format", "列表", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command: "Get-Item .\\package.json | Format-List *",
        description: {
          en: "Inspect all metadata properties of package.json.",
          zh: "查看 package.json 的全部属性详情。",
        },
      },
    ],
  },
  {
    id: "ps-convertto-json",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Convert object to JSON string",
      zh: "将对象序列化为 JSON 字符串",
    },
    command: "ConvertTo-Json -Depth 5",
    description: {
      en: "Serialize PowerShell objects to JSON with explicit nesting depth (default depth is 2).",
      zh: "将管道对象转换为 JSON 字符串并指定嵌套深度（默认深度仅 2 层）。",
    },
    keywords: [
      "powershell",
      "ConvertTo-Json",
      "json",
      "Depth",
      "serialize",
      "转JSON",
      "序列化",
    ],
    tags: ["json", "serialize", "转换", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-Depth",
        description: {
          en: "Maximum object nesting depth included in the JSON output.",
          zh: "允许递归序列化的最大对象嵌套层级。",
        },
      },
    ],
  },
  {
    id: "ps-convertfrom-json",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Parse JSON string into PowerShell object",
      zh: "将 JSON 字符串解析为对象",
    },
    command: "ConvertFrom-Json",
    description: {
      en: "Parse a JSON-formatted string into PowerShell objects for property access and filtering (similar to jq).",
      zh: "将 JSON 字符串反序列化为可查询的 PowerShell 对象（类似 jq）。",
    },
    keywords: [
      "powershell",
      "ConvertFrom-Json",
      "json",
      "jq",
      "parse",
      "解析JSON",
      "反序列化",
    ],
    tags: ["json", "jq", "parse", "解析", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    examples: [
      {
        command: 'Get-Content ".\\package.json" -Raw | ConvertFrom-Json',
        description: {
          en: "Read and parse package.json into an inspectable object.",
          zh: "读取 package.json 并解析为可直接访问属性的对象。",
        },
      },
    ],
  },
  {
    id: "ps-export-csv",
    category: "powershell",
    subcategory: "ps-pipeline",
    name: {
      en: "Export pipeline objects to CSV file",
      zh: "将管道对象导出为 CSV 文件",
    },
    command:
      'Export-Csv -Path ".\\result.csv" -NoTypeInformation -Encoding UTF8',
    description: {
      en: "Export structured pipeline objects to a UTF-8 CSV file without the legacy .NET type header line.",
      zh: "将管道对象导出为 UTF-8 编码的 CSV 文件，并省略冗余类型头行。",
    },
    keywords: [
      "powershell",
      "Export-Csv",
      "csv",
      "NoTypeInformation",
      "UTF8",
      "导出CSV",
      "表格",
    ],
    tags: ["csv", "export", "utf8", "导出", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-NoTypeInformation",
        description: {
          en: "Omit the #TYPE header line (important in Windows PowerShell 5.1).",
          zh: "省略首行 #TYPE 类型声明（Windows PowerShell 5.1 必备）。",
        },
      },
      {
        name: "-Encoding",
        description: {
          en: "Output file character encoding (e.g., UTF8).",
          zh: "导出文件使用的字符编码（如 UTF8）。",
        },
      },
    ],
  },

  // =========================================================================
  // 4. Processes & Services (进程与系统服务管理) — 6 entries
  // =========================================================================
  {
    id: "ps-top-cpu-processes",
    category: "powershell",
    subcategory: "ps-process-service",
    name: {
      en: "Show top 10 processes by CPU usage",
      zh: "查看 CPU 占用最高的 10 个进程",
    },
    command:
      "Get-Process | Sort-Object CPU -Descending | Select-Object -First 10",
    description: {
      en: "List the 10 processes with the highest cumulative CPU usage (aliases: ps, gps).",
      zh: "按 CPU 占用降序查看前 10 个进程（别名 ps / gps）。",
    },
    keywords: [
      "powershell",
      "Get-Process",
      "ps",
      "gps",
      "CPU",
      "top",
      "进程",
      "性能",
    ],
    tags: ["ps", "gps", "cpu", "process", "进程", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-find-process-by-name",
    category: "powershell",
    subcategory: "ps-process-service",
    name: {
      en: "Find running processes by name",
      zh: "按名称查找正在运行的进程",
    },
    command: 'Get-Process -Name "node*"',
    description: {
      en: "Find running processes whose names match a wildcard pattern such as node* (aliases: ps, gps).",
      zh: "按名称通配符查找正在运行的进程（例如 node*；别名 ps / gps）。",
    },
    keywords: [
      "powershell",
      "Get-Process",
      "ps",
      "gps",
      "node",
      "process",
      "查找进程",
      "进程名",
    ],
    tags: ["ps", "process", "进程", "查找", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-stop-process-force",
    category: "powershell",
    subcategory: "ps-process-service",
    name: {
      en: "Force terminate process by PID",
      zh: "按 PID 强制终止进程",
    },
    command: "Stop-Process -Id 12345 -Force",
    description: {
      en: "Forcefully terminate a running process by its numeric PID (aliases: kill, spps).",
      zh: "按进程号 PID 强制结束指定进程（别名 kill / spps）。",
    },
    keywords: [
      "powershell",
      "Stop-Process",
      "kill",
      "spps",
      "pid",
      "Force",
      "结束进程",
      "杀死进程",
    ],
    tags: ["kill", "spps", "pid", "process", "进程", "danger"],
    platforms: ["windows", "linux", "macos"],
    risk: "danger",
    warning: {
      en: "Immediately terminates the target process without saving state. Verify the PID first.",
      zh: "会立即强制结束目标进程且不保存未提交数据，执行前请先核对 PID。",
    },
    parameters: [
      {
        name: "-Id",
        description: {
          en: "Numeric Process ID (PID) of the process to stop.",
          zh: "要终止的目标进程 PID。",
        },
      },
      {
        name: "-Force",
        description: {
          en: "Terminate without confirmation prompt.",
          zh: "跳过确认提示并强制结束进程。",
        },
      },
    ],
  },
  {
    id: "ps-start-process-admin",
    category: "powershell",
    subcategory: "ps-process-service",
    name: {
      en: "Launch process or terminal as Administrator",
      zh: "以管理员身份启动新进程/终端",
    },
    command: "Start-Process powershell -Verb RunAs",
    description: {
      en: "Start a new elevated Windows PowerShell terminal via UAC (use pwsh for PowerShell 7+; alias: start, saps).",
      zh: "通过 UAC 提权以管理员身份启动新的 PowerShell 终端（PowerShell 7+ 可替换为 pwsh；别名 start）。",
    },
    keywords: [
      "powershell",
      "Start-Process",
      "start",
      "saps",
      "RunAs",
      "sudo",
      "admin",
      "管理员",
      "提权",
    ],
    tags: ["start", "sudo", "admin", "管理员", "caution"],
    platforms: ["windows"],
    risk: "caution",
    warning: {
      en: "Triggers a Windows UAC elevation prompt; commands executed in the elevated window have administrator privileges.",
      zh: "会触发 Windows UAC 提权确认，新窗口中的命令将以管理员权限运行。",
    },
    examples: [
      {
        command: "Start-Process pwsh -Verb RunAs",
        description: {
          en: "Open PowerShell 7+ as Administrator.",
          zh: "以管理员身份启动 PowerShell 7+（pwsh）。",
        },
      },
    ],
  },
  {
    id: "ps-get-running-services",
    category: "powershell",
    subcategory: "ps-process-service",
    name: {
      en: "List running Windows services",
      zh: "列出所有正在运行的 Windows 服务",
    },
    command: "Get-Service | Where-Object Status -eq 'Running'",
    description: {
      en: "Query all Windows services currently in the Running state (alias: gsv).",
      zh: "列出当前状态为 Running 的所有 Windows 系统服务（别名 gsv）。",
    },
    keywords: [
      "powershell",
      "Get-Service",
      "gsv",
      "service",
      "Running",
      "服务",
      "系统服务",
    ],
    tags: ["gsv", "service", "服务", "safe"],
    platforms: ["windows"],
    risk: "safe",
  },
  {
    id: "ps-manage-service",
    category: "powershell",
    subcategory: "ps-process-service",
    name: {
      en: "Start, stop, or restart a Windows service",
      zh: "启动、停止或重启指定服务",
    },
    command: 'Restart-Service -Name "Spooler"',
    description: {
      en: "Restart a Windows service by name (pair with Start-Service / Stop-Service; usually requires Administrator privileges).",
      zh: "重启指定 Windows 服务（同类命令 Start-Service / Stop-Service；通常需要管理员权限）。",
    },
    keywords: [
      "powershell",
      "Restart-Service",
      "Start-Service",
      "Stop-Service",
      "service",
      "Spooler",
      "重启服务",
      "启动服务",
      "停止服务",
    ],
    tags: ["service", "restart", "服务", "重启", "caution"],
    platforms: ["windows"],
    risk: "caution",
    warning: {
      en: "Stopping or restarting a system service interrupts active jobs depending on it and typically requires an elevated terminal.",
      zh: "停止或重启系统服务会中断依赖该服务的任务，且通常需要管理员权限。",
    },
    examples: [
      {
        command: 'Start-Service -Name "Spooler"',
        description: {
          en: "Start the specified Windows service.",
          zh: "启动指定的 Windows 服务。",
        },
      },
      {
        command: 'Stop-Service -Name "Spooler"',
        description: {
          en: "Stop the specified Windows service.",
          zh: "停止指定的 Windows 服务。",
        },
      },
    ],
  },

  // =========================================================================
  // 5. Networking & HTTP (网络诊断与 HTTP 请求) — 7 entries
  // =========================================================================
  {
    id: "ps-test-netconnection",
    category: "powershell",
    subcategory: "ps-network",
    name: {
      en: "Test remote host and TCP port connectivity",
      zh: "测试远程主机连通性与端口开放状态",
    },
    command: 'Test-NetConnection -ComputerName "github.com" -Port 443',
    description: {
      en: "Diagnose network reachability and test whether a remote TCP port is open (similar to nc / telnet; alias: tnc).",
      zh: "测试远程主机连通性与指定 TCP 端口是否开放（类似 nc / telnet；别名 tnc）。",
    },
    keywords: [
      "powershell",
      "Test-NetConnection",
      "tnc",
      "port",
      "telnet",
      "nc",
      "ping",
      "端口",
      "连通性",
      "网络测试",
    ],
    tags: ["tnc", "port", "network", "端口", "网络", "safe"],
    platforms: ["windows"],
    risk: "safe",
    parameters: [
      {
        name: "-ComputerName",
        description: {
          en: "Target hostname or IP address.",
          zh: "目标主机名或 IP 地址。",
        },
      },
      {
        name: "-Port",
        description: {
          en: "TCP port number to probe.",
          zh: "要探测的目标 TCP 端口号。",
        },
      },
    ],
  },
  {
    id: "ps-get-nettcpconnection-port",
    category: "powershell",
    subcategory: "ps-network",
    name: {
      en: "Inspect local port listener and owning PID",
      zh: "查看指定本地端口监听状态与占用进程",
    },
    command: "Get-NetTCPConnection -LocalPort 8080",
    description: {
      en: "Check TCP connections on a local port and view the OwningProcess PID (similar to lsof / netstat).",
      zh: "查看指定本地端口的 TCP 连接状态与占用进程 PID（类似 lsof / netstat）。",
    },
    keywords: [
      "powershell",
      "Get-NetTCPConnection",
      "LocalPort",
      "port",
      "pid",
      "netstat",
      "lsof",
      "端口占用",
      "端口",
      "监听",
    ],
    tags: ["port", "netstat", "lsof", "端口", "监听", "safe"],
    platforms: ["windows"],
    risk: "safe",
    examples: [
      {
        command:
          "Get-NetTCPConnection -LocalPort 8080 | Select-Object LocalAddress, LocalPort, State, OwningProcess",
        description: {
          en: "Display the port state alongside the owning process ID.",
          zh: "输出端口监听状态与对应的占用进程 ID。",
        },
      },
    ],
  },
  {
    id: "ps-get-netipaddress",
    category: "powershell",
    subcategory: "ps-network",
    name: {
      en: "Show local IPv4 addresses",
      zh: "查看本机 IPv4 网络接口与地址",
    },
    command: "Get-NetIPAddress -AddressFamily IPv4",
    description: {
      en: "List IPv4 addresses and network interface configurations on the local host (similar to ipconfig / ip addr).",
      zh: "查看本机 IPv4 网络接口与 IP 地址配置（类似 ipconfig / ip addr）。",
    },
    keywords: [
      "powershell",
      "Get-NetIPAddress",
      "IPv4",
      "ip",
      "ipconfig",
      "ifconfig",
      "网络接口",
      "本机IP",
    ],
    tags: ["ip", "ipv4", "ipconfig", "网络", "safe"],
    platforms: ["windows"],
    risk: "safe",
  },
  {
    id: "ps-resolve-dnsname",
    category: "powershell",
    subcategory: "ps-network",
    name: {
      en: "Resolve DNS records",
      zh: "执行 DNS 域名解析查询",
    },
    command: 'Resolve-DnsName -Name "example.com" -Type A',
    description: {
      en: "Query DNS records for a domain name (similar to nslookup / dig).",
      zh: "查询指定域名的 DNS 解析记录（类似 nslookup / dig）。",
    },
    keywords: [
      "powershell",
      "Resolve-DnsName",
      "dns",
      "nslookup",
      "dig",
      "域名解析",
      "DNS查询",
    ],
    tags: ["dns", "nslookup", "dig", "域名", "safe"],
    platforms: ["windows"],
    risk: "safe",
    parameters: [
      {
        name: "-Type",
        description: {
          en: "DNS record type to query (e.g., A, AAAA, CNAME, MX, TXT).",
          zh: "要查询的 DNS 记录类型（如 A、AAAA、CNAME、MX、TXT）。",
        },
      },
    ],
  },
  {
    id: "ps-clear-dns-cache",
    category: "powershell",
    subcategory: "ps-network",
    name: {
      en: "Flush local DNS client cache",
      zh: "刷新本地 DNS 解析缓存",
    },
    command: "Clear-DnsClientCache",
    description: {
      en: "Clear the local Windows DNS resolver cache (equivalent to ipconfig /flushdns).",
      zh: "清空本地 Windows DNS 客户端解析缓存（等价于 ipconfig /flushdns）。",
    },
    keywords: [
      "powershell",
      "Clear-DnsClientCache",
      "flushdns",
      "dns",
      "cache",
      "刷新DNS",
      "清理缓存",
    ],
    tags: ["dns", "flushdns", "缓存", "网络", "safe"],
    platforms: ["windows"],
    risk: "safe",
  },
  {
    id: "ps-invoke-restmethod",
    category: "powershell",
    subcategory: "ps-network",
    name: {
      en: "Call REST API and parse JSON response",
      zh: "发送 REST API 请求并自动解析 JSON",
    },
    command:
      'Invoke-RestMethod -Uri "https://api.example.com/data" -Method Get',
    description: {
      en: "Send an HTTP/REST request and automatically deserialize JSON or XML responses into objects (similar to curl; alias: irm).",
      zh: "发送 REST API 请求并自动将 JSON/XML 响应解析为对象（类似 curl；别名 irm）。",
    },
    keywords: [
      "powershell",
      "Invoke-RestMethod",
      "irm",
      "curl",
      "http",
      "rest",
      "api",
      "json",
      "接口请求",
    ],
    tags: ["irm", "curl", "http", "api", "请求", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-Uri",
        description: {
          en: "Target HTTP or HTTPS endpoint URL.",
          zh: "目标 HTTP/HTTPS 接口地址。",
        },
      },
      {
        name: "-Method",
        description: {
          en: "HTTP method such as Get, Post, Put, or Delete.",
          zh: "HTTP 请求方法（如 Get、Post、Put、Delete）。",
        },
      },
    ],
  },
  {
    id: "ps-invoke-webrequest-download",
    category: "powershell",
    subcategory: "ps-network",
    name: {
      en: "Send HTTP request or download file",
      zh: "发起 HTTP 请求或下载文件",
    },
    command:
      'Invoke-WebRequest -Uri "https://example.com/file.zip" -OutFile ".\\file.zip"',
    description: {
      en: "Make an HTTP request and save the response body to a local file (similar to curl -O / wget; alias: iwr).",
      zh: "发起 HTTP 请求并将响应内容下载保存至本地文件（类似 curl / wget；别名 iwr）。",
    },
    keywords: [
      "powershell",
      "Invoke-WebRequest",
      "iwr",
      "curl",
      "wget",
      "download",
      "OutFile",
      "下载",
      "http",
    ],
    tags: ["iwr", "curl", "wget", "download", "下载", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-OutFile",
        description: {
          en: "Local file path where the downloaded response is written.",
          zh: "保存下载内容的本地文件路径。",
        },
      },
    ],
  },

  // =========================================================================
  // 6. System, Env & History (系统信息、环境变量与历史) — 8 entries
  // =========================================================================
  {
    id: "ps-version-table",
    category: "powershell",
    subcategory: "ps-system",
    name: {
      en: "Check PowerShell version and runtime info",
      zh: "查看 PowerShell 版本与运行环境",
    },
    command: "$PSVersionTable",
    description: {
      en: "Display the current PowerShell version, edition (Desktop 5.1 vs Core 7+), and OS platform details.",
      zh: "查看当前 PowerShell 版本号、版本类型（Desktop 5.1 / Core 7+）与运行平台信息。",
    },
    keywords: [
      "powershell",
      "PSVersionTable",
      "version",
      "pwsh",
      "版本",
      "环境信息",
    ],
    tags: ["version", "system", "版本", "系统", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-get-computerinfo",
    category: "powershell",
    subcategory: "ps-system",
    name: {
      en: "Inspect OS and hardware summary",
      zh: "查看操作系统与硬件基本信息",
    },
    command: "Get-ComputerInfo | Select-Object CsName, OsName, OsVersion",
    description: {
      en: "Retrieve Windows computer name, OS edition, and version metadata (similar to systeminfo / uname).",
      zh: "查看计算机名、操作系统名称与版本号等系统基本信息（类似 systeminfo）。",
    },
    keywords: [
      "powershell",
      "Get-ComputerInfo",
      "systeminfo",
      "os",
      "hardware",
      "系统信息",
      "操作系统",
    ],
    tags: ["system", "os", "systeminfo", "系统信息", "safe"],
    platforms: ["windows"],
    risk: "safe",
  },
  {
    id: "ps-list-env-vars",
    category: "powershell",
    subcategory: "ps-system",
    name: {
      en: "List all environment variables",
      zh: "列出当前会话的所有环境变量",
    },
    command: "Get-ChildItem Env:",
    description: {
      en: "List all environment variables available in the current PowerShell session (similar to env / printenv).",
      zh: "列出当前终端会话中的全部环境变量（类似 Linux env / printenv）。",
    },
    keywords: [
      "powershell",
      "Get-ChildItem",
      "Env:",
      "env",
      "printenv",
      "environment",
      "环境变量",
    ],
    tags: ["env", "environment", "环境变量", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-split-path-env",
    category: "powershell",
    subcategory: "ps-system",
    name: {
      en: "Display PATH entries line by line",
      zh: "逐行清晰查看 PATH 环境变量",
    },
    command: "$env:PATH -split ';'",
    description: {
      en: "Split the Windows PATH environment variable by semicolon so each directory prints on its own line.",
      zh: "按分号拆分 Windows 的 PATH 环境变量并逐行输出，便于排查路径顺序。",
    },
    keywords: [
      "powershell",
      "env:PATH",
      "PATH",
      "split",
      "env",
      "环境变量",
      "路径",
    ],
    tags: ["env", "path", "环境变量", "safe"],
    platforms: ["windows"],
    risk: "safe",
  },
  {
    id: "ps-set-temp-env",
    category: "powershell",
    subcategory: "ps-system",
    name: {
      en: "Set temporary environment variable for session",
      zh: "为当前会话临时设置环境变量",
    },
    command: '$env:NODE_ENV = "production"',
    description: {
      en: "Assign an environment variable scoped only to the current PowerShell session (similar to export VAR=val).",
      zh: "为当前终端会话临时设置环境变量，关闭窗口后失效（类似 Linux export）。",
    },
    keywords: [
      "powershell",
      "env",
      "export",
      "NODE_ENV",
      "set",
      "临时环境变量",
      "环境变量",
    ],
    tags: ["env", "export", "环境变量", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-set-permanent-env",
    category: "powershell",
    subcategory: "ps-system",
    name: {
      en: "Persist user-level environment variable",
      zh: "永久设置用户级环境变量",
    },
    command: '[Environment]::SetEnvironmentVariable("MY_VAR", "val", "User")',
    description: {
      en: "Persist an environment variable in the current user's profile (takes effect in newly opened terminals).",
      zh: "永久写入当前用户级环境变量（新开终端会话后生效）。",
    },
    keywords: [
      "powershell",
      "SetEnvironmentVariable",
      "Environment",
      "env",
      "setx",
      "永久环境变量",
      "环境变量",
    ],
    tags: ["env", "setx", "环境变量", "caution"],
    platforms: ["windows"],
    risk: "caution",
    warning: {
      en: "Modifies persistent Windows user environment variables; open a new terminal for the change to take effect.",
      zh: "会持久化修改当前用户的 Windows 环境变量，需重新打开终端后生效。",
    },
  },
  {
    id: "ps-get-history",
    category: "powershell",
    subcategory: "ps-system",
    name: {
      en: "Show session command history",
      zh: "查看当前会话命令历史",
    },
    command: "Get-History",
    description: {
      en: "Display commands executed during the current PowerShell session (aliases: h, history, ghy).",
      zh: "查看当前会话中执行过的命令历史记录（别名 h / history）。",
    },
    keywords: [
      "powershell",
      "Get-History",
      "history",
      "h",
      "ghy",
      "历史命令",
      "命令历史",
    ],
    tags: ["history", "h", "历史", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-clear-host",
    category: "powershell",
    subcategory: "ps-system",
    name: {
      en: "Clear terminal screen",
      zh: "清空当前终端屏幕显示",
    },
    command: "Clear-Host",
    description: {
      en: "Clear the console buffer display in the current terminal window (aliases: cls, clear).",
      zh: "清空当前终端屏幕显示内容（别名 cls / clear）。",
    },
    keywords: ["powershell", "Clear-Host", "cls", "clear", "清屏", "清空终端"],
    tags: ["cls", "clear", "清屏", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },

  // =========================================================================
  // 7. Archive & Checksum (压缩归档与哈希校验) — 3 entries
  // =========================================================================
  {
    id: "ps-compress-archive",
    category: "powershell",
    subcategory: "ps-archive",
    name: {
      en: "Create ZIP archive from files or directory",
      zh: "将文件或目录打包为 ZIP 压缩包",
    },
    command:
      'Compress-Archive -Path ".\\dist\\*" -DestinationPath ".\\release.zip" -Force',
    description: {
      en: "Package files or folders into a ZIP archive, overwriting an existing archive when -Force is set (similar to zip).",
      zh: "将文件或目录打包为 ZIP 压缩包，加 -Force 覆盖已有压缩包（类似 zip）。",
    },
    keywords: [
      "powershell",
      "Compress-Archive",
      "zip",
      "compress",
      "archive",
      "压缩",
      "打包",
    ],
    tags: ["zip", "compress", "archive", "压缩", "打包", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-DestinationPath",
        description: {
          en: "Output path for the generated .zip archive.",
          zh: "生成的 .zip 压缩包输出路径。",
        },
      },
      {
        name: "-Force",
        description: {
          en: "Overwrite the destination archive if it already exists.",
          zh: "目标压缩包已存在时直接覆盖。",
        },
      },
    ],
  },
  {
    id: "ps-expand-archive",
    category: "powershell",
    subcategory: "ps-archive",
    name: {
      en: "Extract ZIP archive to directory",
      zh: "解压 ZIP 压缩包至指定目录",
    },
    command:
      'Expand-Archive -Path ".\\release.zip" -DestinationPath ".\\unzipped" -Force',
    description: {
      en: "Extract all files from a ZIP archive into a target directory (similar to unzip).",
      zh: "将 ZIP 压缩包解压至指定目录（类似 unzip）。",
    },
    keywords: [
      "powershell",
      "Expand-Archive",
      "unzip",
      "zip",
      "extract",
      "解压",
      "压缩包",
    ],
    tags: ["zip", "unzip", "extract", "解压", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-DestinationPath",
        description: {
          en: "Directory where archive contents are extracted.",
          zh: "解压文件的目标输出目录。",
        },
      },
      {
        name: "-Force",
        description: {
          en: "Overwrite existing files in the destination directory.",
          zh: "覆盖目标目录中已有的同名文件。",
        },
      },
    ],
  },
  {
    id: "ps-get-filehash",
    category: "powershell",
    subcategory: "ps-archive",
    name: {
      en: "Compute file SHA256 or MD5 checksum",
      zh: "计算文件 SHA256 / MD5 哈希值",
    },
    command: 'Get-FileHash -Path ".\\installer.exe" -Algorithm SHA256',
    description: {
      en: "Compute a cryptographic hash (SHA256, SHA512, MD5, etc.) to verify file integrity (similar to sha256sum / certutil).",
      zh: "计算文件的 SHA256 / MD5 等哈希值用于完整性校验（类似 sha256sum）。",
    },
    keywords: [
      "powershell",
      "Get-FileHash",
      "sha256",
      "sha256sum",
      "md5",
      "checksum",
      "hash",
      "哈希",
      "校验和",
    ],
    tags: ["hash", "sha256", "md5", "checksum", "哈希", "校验", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
    parameters: [
      {
        name: "-Algorithm",
        description: {
          en: "Hash algorithm: SHA256 (default), SHA384, SHA512, SHA1, or MD5.",
          zh: "哈希算法，可选 SHA256（默认）、SHA384、SHA512、SHA1 或 MD5。",
        },
      },
    ],
  },

  // =========================================================================
  // 8. Execution Policy, Modules & Help (脚本执行策略、模块与帮助) — 9 entries
  // =========================================================================
  {
    id: "ps-get-execution-policy",
    category: "powershell",
    subcategory: "ps-policy-help",
    name: {
      en: "List script execution policies by scope",
      zh: "查看各作用域的脚本执行策略",
    },
    command: "Get-ExecutionPolicy -List",
    description: {
      en: "Show the effective PowerShell script execution policy for every precedence scope.",
      zh: "按优先级列出各作用域的 PowerShell 脚本执行策略。",
    },
    keywords: [
      "powershell",
      "Get-ExecutionPolicy",
      "ExecutionPolicy",
      "policy",
      "ps1",
      "执行策略",
      "权限",
    ],
    tags: ["ExecutionPolicy", "policy", "权限", "执行策略", "safe"],
    platforms: ["windows"],
    risk: "safe",
  },
  {
    id: "ps-set-execution-policy",
    category: "powershell",
    subcategory: "ps-policy-help",
    name: {
      en: "Allow local scripts for current user",
      zh: "允许当前用户运行本地脚本",
    },
    command:
      "Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned",
    description: {
      en: "Allow the current user to run locally created .ps1 scripts while requiring signatures for downloaded scripts.",
      zh: "将当前用户作用域的执行策略设为 RemoteSigned，允许运行本地编写的 .ps1 脚本。",
    },
    keywords: [
      "powershell",
      "Set-ExecutionPolicy",
      "ExecutionPolicy",
      "RemoteSigned",
      "CurrentUser",
      "ps1",
      "执行策略",
      "权限",
      "禁止运行脚本",
    ],
    tags: ["ExecutionPolicy", "RemoteSigned", "权限", "执行策略", "caution"],
    platforms: ["windows"],
    risk: "caution",
    warning: {
      en: "Relaxes script execution restrictions for your Windows user account. Only run trusted scripts.",
      zh: "会放宽当前用户账户的脚本执行限制，请仅运行来源可信的脚本。",
    },
  },
  {
    id: "ps-bypass-execution-policy",
    category: "powershell",
    subcategory: "ps-policy-help",
    name: {
      en: "Run a script once bypassing execution policy",
      zh: "单次绕过执行策略运行脚本",
    },
    command: 'powershell -ExecutionPolicy Bypass -File ".\\script.ps1"',
    description: {
      en: "Execute a single .ps1 script with Bypass policy for that process only without changing system settings.",
      zh: "仅在本次进程中绕过执行策略运行指定 .ps1 脚本，不修改全局策略配置。",
    },
    keywords: [
      "powershell",
      "ExecutionPolicy",
      "Bypass",
      "File",
      "ps1",
      "执行策略",
      "运行脚本",
      "权限",
    ],
    tags: ["ExecutionPolicy", "Bypass", "ps1", "执行策略", "caution"],
    platforms: ["windows"],
    risk: "caution",
    warning: {
      en: "Bypasses script execution checks for this invocation. Inspect the script contents before running.",
      zh: "会在本次调用中跳过脚本签名与策略检查，运行前请先审阅脚本内容。",
    },
  },
  {
    id: "ps-get-command",
    category: "powershell",
    subcategory: "ps-policy-help",
    name: {
      en: "Search available Cmdlets, functions, or aliases",
      zh: "按关键词模糊查找可用命令",
    },
    command: "Get-Command *network*",
    description: {
      en: "Discover installed Cmdlets, functions, workflows, and aliases matching a wildcard keyword (alias: gcm).",
      zh: "按关键词模糊查找可用的 Cmdlet、函数或别名（别名 gcm）。",
    },
    keywords: [
      "powershell",
      "Get-Command",
      "gcm",
      "which",
      "cmdlet",
      "查找命令",
      "搜索命令",
    ],
    tags: ["gcm", "which", "cmdlet", "帮助", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-get-alias-name",
    category: "powershell",
    subcategory: "ps-policy-help",
    name: {
      en: "Resolve alias to standard Cmdlet",
      zh: "查询别名对应的标准 Cmdlet",
    },
    command: 'Get-Alias -Name "ls"',
    description: {
      en: "Look up which standard PowerShell Cmdlet an alias points to (alias: gal).",
      zh: "查询指定别名（如 ls、irm、cat）对应的标准 Cmdlet（别名 gal）。",
    },
    keywords: [
      "powershell",
      "Get-Alias",
      "gal",
      "alias",
      "ls",
      "别名",
      "查询别名",
    ],
    tags: ["gal", "alias", "别名", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-get-alias-definition",
    category: "powershell",
    subcategory: "ps-policy-help",
    name: {
      en: "Find aliases for a standard Cmdlet",
      zh: "反向查询标准 Cmdlet 的别名",
    },
    command: 'Get-Alias -Definition "Get-ChildItem"',
    description: {
      en: "Reverse-lookup all aliases registered for a given standard Cmdlet (alias: gal).",
      zh: "反向查询指定标准 Cmdlet 已注册的所有简短别名（别名 gal）。",
    },
    keywords: [
      "powershell",
      "Get-Alias",
      "gal",
      "Definition",
      "alias",
      "别名",
      "反向查询",
    ],
    tags: ["gal", "alias", "别名", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-get-help-examples",
    category: "powershell",
    subcategory: "ps-policy-help",
    name: {
      en: "View official usage examples for a command",
      zh: "查看指定命令的官方使用示例",
    },
    command: "Get-Help Get-ChildItem -Examples",
    description: {
      en: "Display built-in documentation and practical usage examples for a Cmdlet (aliases: help, man).",
      zh: "查看指定命令的官方帮助文档与使用示例（别名 help / man）。",
    },
    keywords: [
      "powershell",
      "Get-Help",
      "help",
      "man",
      "Examples",
      "帮助文档",
      "示例",
    ],
    tags: ["help", "man", "帮助", "文档", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-get-module-available",
    category: "powershell",
    subcategory: "ps-policy-help",
    name: {
      en: "List installed PowerShell modules",
      zh: "查看本机已安装的 PowerShell 模块",
    },
    command: "Get-Module -ListAvailable",
    description: {
      en: "List all PowerShell modules installed across module paths on the system (alias: gmo).",
      zh: "列出本机模块路径中已安装的所有 PowerShell 模块（别名 gmo）。",
    },
    keywords: [
      "powershell",
      "Get-Module",
      "gmo",
      "ListAvailable",
      "module",
      "模块",
      "已安装模块",
    ],
    tags: ["gmo", "module", "模块", "safe"],
    platforms: ["windows", "linux", "macos"],
    risk: "safe",
  },
  {
    id: "ps-install-module",
    category: "powershell",
    subcategory: "ps-policy-help",
    name: {
      en: "Install module from PowerShell Gallery",
      zh: "从 PowerShell Gallery 安装模块",
    },
    command: "Install-Module -Name PSReadLine -Scope CurrentUser",
    description: {
      en: "Download and install a module from PowerShell Gallery for the current user without requiring administrator privileges.",
      zh: "从 PowerShell Gallery 为当前用户安装模块（无需管理员权限）。",
    },
    keywords: [
      "powershell",
      "Install-Module",
      "PSReadLine",
      "CurrentUser",
      "gallery",
      "module",
      "安装模块",
      "模块",
    ],
    tags: ["module", "install", "模块", "安装", "caution"],
    platforms: ["windows", "linux", "macos"],
    risk: "caution",
    warning: {
      en: "Downloads and installs packages from the remote PowerShell Gallery repository.",
      zh: "会从远程 PowerShell Gallery 仓库下载并安装模块，请确认模块名称可信。",
    },
    parameters: [
      {
        name: "-Scope",
        description: {
          en: "Install scope: CurrentUser (no elevation) or AllUsers (requires admin).",
          zh: "安装作用域：CurrentUser（无需提权）或 AllUsers（需管理员权限）。",
        },
      },
    ],
  },
];
