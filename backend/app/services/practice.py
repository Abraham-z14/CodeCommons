import ast


MAX_PRACTICE_LENGTH = 10_000
XP_PER_COMPLETION = 10


EXERCISES = (
    {
        "id": "repair-parenthesis",
        "category": "incorrect",
        "title": "Close the expression",
        "difficulty": "Beginner",
        "instructions": (
            "Keep the message variable unchanged. "
            "Repair the print statement so it displays the message."
        ),
        "starter_code": (
            'message = "Hello"\n'
            'print(message'
        ),
        "hint": (
            "Every opening parenthesis in a function call "
            "needs a matching closing parenthesis."
        ),
        "expected": (
            'message = "Hello"\n'
            'print(message)'
        ),
        "checks": (
            "Preserve the message variable.",
            "Complete the print statement."
        ),
    },
    {
        "id": "strengthen-exception",
        "category": "warning",
        "title": "Catch a specific exception",
        "difficulty": "Beginner",
        "instructions": (
            "Keep the existing value and conversion logic. "
            "Replace the bare except with a ValueError handler."
        ),
        "starter_code": (
            'value = "42"\n'
            'try:\n'
            '    number = int(value)\n'
            'except:\n'
            '    number = 0'
        ),
        "hint": (
            "Which exception does int() raise when a string "
            "cannot be converted into an integer?"
        ),
        "expected": (
            'value = "42"\n'
            'try:\n'
            '    number = int(value)\n'
            'except ValueError:\n'
            '    number = 0'
        ),
        "checks": (
            "Preserve the original value.",
            "Catch ValueError specifically."
        ),
    },
    {
        "id": "simplify-boolean",
        "category": "simplification",
        "title": "Simplify a Boolean function",
        "difficulty": "Beginner",
        "instructions": (
            "Replace the conditional branches with a single "
            "return statement using bool(value). "
            "Keep the existing function name and result assignment."
        ),
        "starter_code": (
            'def is_ready(value):\n'
            '    if value:\n'
            '        return True\n'
            '    else:\n'
            '        return False\n\n'
            'result = is_ready(1)'
        ),
        "hint": (
            "The bool() function converts a value into "
            "True or False according to its truthiness."
        ),
        "expected": (
            'def is_ready(value):\n'
            '    return bool(value)\n\n'
            'result = is_ready(1)'
        ),
        "checks": (
            "Simplify the function using bool().",
            "Preserve the result assignment."
        ),
    },
    {
        "id": "understand-imports",
        "category": "learning",
        "title": "Import what you need",
        "difficulty": "Beginner",
        "instructions": (
            "Replace the wildcard import with an explicit "
            "import of sqrt from the math module. "
            "Keep the result assignment unchanged."
        ),
        "starter_code": (
            'from math import *\n'
            'result = sqrt(25)'
        ),
        "hint": (
            "Python supports importing individual names "
            "using the from ... import ... syntax."
        ),
        "expected": (
            'from math import sqrt\n'
            'result = sqrt(25)'
        ),
        "checks": (
            "Import sqrt explicitly.",
            "Preserve the calculation."
        ),
    },
    {
        "id": "repair-function-colon",
        "category": "incorrect",
        "title": "Complete the function definition",
        "difficulty": "Beginner",
        "instructions": (
            "Repair the function definition without changing "
            "its name, parameter, calculation, or result assignment."
        ),
        "starter_code": (
            'def double(value)\n'
            '    return value * 2\n\n'
            'result = double(4)'
        ),
        "hint": (
            "A Python function definition must end "
            "with a colon before its indented body begins."
        ),
        "expected": (
            'def double(value):\n'
            '    return value * 2\n\n'
            'result = double(4)'
        ),
        "checks": (
            "Repair the function definition.",
            "Preserve the result assignment."
        ),
    },
    {
        "id": "strengthen-mutable-default",
        "category": "warning",
        "title": "Avoid shared default lists",
        "difficulty": "Beginner",
        "instructions": (
            "Change the default value of items to None. "
            "Inside collect(), check whether items is None "
            "and create an empty list if needed. "
            "Preserve the remaining code."
        ),
        "starter_code": (
            'def collect(item, items=[]):\n'
            '    items.append(item)\n'
            '    return items\n\n'
            'result = collect("apple")'
        ),
        "hint": (
            "Default lists are created when the function "
            "is defined, not each time it is called. "
            "Use None and create a fresh list inside the function."
        ),
        "expected": (
            'def collect(item, items=None):\n'
            '    if items is None:\n'
            '        items = []\n'
            '    items.append(item)\n'
            '    return items\n\n'
            'result = collect("apple")'
        ),
        "checks": (
            "Replace the mutable default with a safe alternative.",
            "Preserve the result assignment."
        ),
    },
    {
        "id": "simplify-sum",
        "category": "simplification",
        "title": "Let Python calculate the total",
        "difficulty": "Beginner",
        "instructions": (
            "Replace the loop inside total() with a single "
            "return statement using sum(items). "
            "Keep the function definition and result assignment."
        ),
        "starter_code": (
            'def total(items):\n'
            '    result = 0\n'
            '    for item in items:\n'
            '        result += item\n'
            '    return result\n\n'
            'result = total([1, 2, 3])'
        ),
        "hint": (
            "Python has a built-in function that adds "
            "the elements of an iterable."
        ),
        "expected": (
            'def total(items):\n'
            '    return sum(items)\n\n'
            'result = total([1, 2, 3])'
        ),
        "checks": (
            "Simplify the function using sum().",
            "Preserve the result assignment."
        ),
    },
    {
        "id": "understand-enumerate",
        "category": "learning",
        "title": "Understand enumerate()",
        "difficulty": "Beginner",
        "instructions": (
            "Keep the names list unchanged. "
            "Replace the range-based loop with enumerate(). "
            "Use index and name as the loop variables, "
            "start numbering at 1, and print index and name."
        ),
        "starter_code": (
            'names = ["Ada", "Grace"]\n'
            'for index in range(len(names)):\n'
            '    print(index + 1, names[index])'
        ),
        "hint": (
            "enumerate() provides both a counter and "
            "the current element. Its start argument "
            "controls the initial counter value."
        ),
        "expected": (
            'names = ["Ada", "Grace"]\n'
            'for index, name in enumerate(names, start=1):\n'
            '    print(index, name)'
        ),
        "checks": (
            "Preserve the original names list.",
            "Use enumerate() with one-based numbering."
        ),
    },
)


def get_exercise(exercise_id):
    return next(
        (
            exercise for exercise in EXERCISES
            if exercise["id"] == exercise_id
        ),
        None
    )


def public_exercise(exercise):
    return {
        key: value
        for key, value in exercise.items()
        if key != "expected"
    }


def grade_exercise(exercise, code):
    try:
        submitted = ast.parse(code)

        compile(
            submitted,
            "<practice>",
            "exec",
            dont_inherit=True
        )

    except SyntaxError as error:
        return {
            "score": 0,
            "completed": False,
            "syntax_valid": False,
            "feedback": (
                f"Python syntax error on line "
                f"{error.lineno or 1}: {error.msg}"
            ),
            "checks": [],
        }

    expected = ast.parse(exercise["expected"])
    checks = []

    for index, target in enumerate(expected.body):
        passed = (
            index < len(submitted.body)
            and ast.dump(submitted.body[index])
            == ast.dump(target)
        )

        checks.append({
            "description": exercise["checks"][index],
            "passed": passed,
        })

    passed_count = sum(
        check["passed"] for check in checks
    )

    score = round(
        100 * passed_count / len(checks)
    )

    extra_statements = (
        len(submitted.body) > len(expected.body)
    )

    if extra_statements:
        score = min(score, 50)

    completed = score == 100

    if completed:
        feedback = (
            "Your solution matches this exercise's "
            "structural requirements."
        )
    elif extra_statements:
        feedback = (
            "Keep your solution focused on the requested "
            "changes without adding extra statements."
        )
    else:
        feedback = (
            "Review the remaining requirements and "
            "try again whenever you are ready."
        )

    return {
        "score": score,
        "completed": completed,
        "syntax_valid": True,
        "feedback": feedback,
        "checks": checks,
    }
