"""Stands in for PyAV in the Windows app, see build.sh. LiveKit Agents imports it to decode sound files."""

import sys
import types


class _Absent(types.ModuleType):
    __path__ = []

    def __getattr__(self, name):
        if name.startswith("__"):
            raise AttributeError(name)
        return type(name, (), {})


for _name in ("av", "av.container", "av.audio", "av.audio.resampler", "av.error"):
    sys.modules[_name] = _Absent(_name)
