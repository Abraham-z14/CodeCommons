import ast


MAX_CODE_LENGTH = 50_000
MAX_DIAGNOSTICS = 100


def diagnostic(
    category,
    line,
    end_line,
    title,
    explanation,
    hint,
    example="",
):
    return {
        "category": category,
        "line": max(1, line),
        "end_line": max(1, line, end_line),
        "title": title,
        "explanation": explanation,
        "hint": hint,
        "example": example,
    }


def syntax_example(error):
    message = error.msg

    if "'(' was never closed" in message:
        return 'print("Hello")'

    if (
        "expected ':'" in message
        or "expected an indented block" in message
    ):
        return 'if True:\n    print("Ready")'

    if "'return' outside function" in message:
        return 'def answer():\n    return 42'

    return ""


def analyze_python(code):
    diagnostics = []

    try:
        tree = ast.parse(code, filename="<snippet>")

        # Compilation checks contextual syntax without running code.
        compile(tree, "<snippet>", "exec", dont_inherit=True)

    except SyntaxError as error:
        line = error.lineno or 1

        diagnostics.append(diagnostic(
            "incorrect",
            line,
            error.end_lineno or line,
            "Python syntax error",
            error.msg,
            "Examine the indicated line and the surrounding syntax.",
            syntax_example(error)
        ))

        return {
            "syntax_valid": False,
            "truncated": False,
            "diagnostics": [
                {"id": 1, **diagnostics[0]}
            ]
        }

    for node in ast.walk(tree):

        # Bare exception handlers
        if isinstance(node, ast.ExceptHandler) and node.type is None:
            diagnostics.append(diagnostic(
                "warning",
                node.lineno,
                node.lineno,
                "Broad exception handling",
                (
                    "A bare except catches exceptions including "
                    "KeyboardInterrupt and SystemExit. This may "
                    "hide failures or prevent normal interruption."
                ),
                "Consider which specific exceptions you expect.",
                "try:\n    number = int(value)\nexcept ValueError:\n    print('Invalid number')"
            ))

        # Mutable default arguments
        if isinstance(
            node, (ast.FunctionDef, ast.AsyncFunctionDef)
        ):
            defaults = (
                node.args.defaults +
                node.args.kw_defaults
            )

            for default in defaults:
                if isinstance(default, (
                    ast.List,
                    ast.Dict,
                    ast.Set,
                    ast.ListComp,
                    ast.DictComp,
                    ast.SetComp,
                )):
                    diagnostics.append(diagnostic(
                        "warning",
                        default.lineno,
                        default.end_lineno or default.lineno,
                        "Mutable default argument",
                        (
                            "Default arguments are evaluated when "
                            "a function is defined, not every time "
                            "it is called. Mutable defaults may "
                            "retain changes between calls."
                        ),
                        "Consider creating a fresh object inside the function.",
                        "def collect(item, items=None):\n    if items is None:\n        items = []\n    items.append(item)\n    return items"
                    ))

        # Explicit Boolean return branches
        if isinstance(node, ast.If):
            if len(node.body) == 1 and len(node.orelse) == 1:
                first = node.body[0]
                second = node.orelse[0]

                if (
                    isinstance(first, ast.Return)
                    and isinstance(second, ast.Return)
                    and isinstance(first.value, ast.Constant)
                    and isinstance(second.value, ast.Constant)
                    and first.value.value is True
                    and second.value.value is False
                ):
                    diagnostics.append(diagnostic(
                        "simplification",
                        node.lineno,
                        node.end_lineno or node.lineno,
                        "Boolean return branches",
                        (
                            "These branches convert a condition "
                            "into a Boolean result. A direct "
                            "Boolean conversion can sometimes "
                            "express the same intention more clearly."
                        ),
                        "Explore bool() and how Python evaluates truthiness.",
                        "def is_ready(value):\n    return bool(value)"
                    ))

        # Wildcard imports
        if isinstance(node, ast.ImportFrom):
            if any(alias.name == "*" for alias in node.names):
                diagnostics.append(diagnostic(
                    "learning",
                    node.lineno,
                    node.end_lineno or node.lineno,
                    "Understanding imports",
                    (
                        "Wildcard imports introduce multiple "
                        "names into the current namespace. "
                        "Explicit imports can make dependencies "
                        "easier to understand and trace."
                    ),
                    "Explore how modules and namespaces work.",
                    "from math import sqrt\n\nprint(sqrt(25))"
                ))

    diagnostics.sort(key=lambda item: (
        item["line"],
        item["end_line"],
        item["category"],
    ))

    return {
        "syntax_valid": True,
        "truncated": len(diagnostics) > MAX_DIAGNOSTICS,
        "diagnostics": [
            {"id": index, **item}
            for index, item in enumerate(
                diagnostics[:MAX_DIAGNOSTICS], start=1
            )
        ],
    }
