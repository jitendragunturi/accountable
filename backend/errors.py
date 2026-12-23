class RuleError(Exception):
    """A broken rule, with the field it belongs to and a plain message."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


class NotFound(Exception):
    def __init__(self, what: str):
        super().__init__(f"That {what} no longer exists")
