from flask import jsonify, request

from ..extensions import db


MAX_PER_PAGE = 100
MAX_PAGE = 1_000_000


def positive_integer(name, default, maximum):
    values = request.args.getlist(name)

    if not values:
        return default

    message = f"{name} must be an integer from 1 to {maximum}."

    if len(values) != 1:
        raise ValueError(message)

    raw = values[0]

    if (
        not raw.isascii()
        or not raw.isdecimal()
        or len(raw) > len(str(maximum))
    ):
        raise ValueError(message)

    value = int(raw)

    if not 1 <= value <= maximum:
        raise ValueError(message)

    return value


def paginated_response(
    statement,
    collection,
    serializer,
    default_per_page=20,
    reverse=False,
    extra=None
):
    try:
        page_number = positive_integer(
            "page", 1, MAX_PAGE
        )

        per_page = positive_integer(
            "per_page", default_per_page, MAX_PER_PAGE
        )

    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    page = db.paginate(
        statement,
        page=page_number,
        per_page=per_page,
        max_per_page=MAX_PER_PAGE,
        error_out=False
    )

    items = reversed(page.items) if reverse else page.items

    return jsonify({
        **(extra or {}),
        collection: [
            serializer(item)
            for item in items
        ],
        "pagination": {
            "page": page.page,
            "per_page": page.per_page,
            "total": page.total,
            "pages": page.pages,
            "has_next": page.has_next,
            "has_prev": page.has_prev
        }
    }), 200
