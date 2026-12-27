"""Python runs this first. The server is written for Python 3.15; the Windows app has 3.14,
the newest that the captions helper works with, see build.sh. This adds what 3.14 lacks."""

import builtins


class frozendict(dict):  # noqa: N801
    """A dict that can't change, as in Python 3.15."""

    def _no(self, *_args, **_kwargs):
        raise TypeError("frozendict can't be changed")

    __setitem__ = __delitem__ = __ior__ = clear = pop = popitem = setdefault = _no
    update = _no

    def __hash__(self):
        return hash(frozenset(self.items()))

    def __or__(self, other):
        return frozendict({**self, **other})

    def copy(self):
        """The same one: it can't change."""
        return self

    def __reduce__(self):
        return (frozendict, (dict(self),))


if not hasattr(builtins, "frozendict"):
    builtins.frozendict = frozendict
