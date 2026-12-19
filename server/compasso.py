#!/usr/bin/env python3
"""Atalho antigo. O servidor local agora é server/orbit.py.

Mantido para launchd, atalhos e o teste de exclusão de conta que ainda
apontam para este arquivo. Quem inicia por aqui recebe um aviso e segue
no servidor novo, com o mesmo banco e as mesmas rotas.
"""
import importlib.util
import sys
from pathlib import Path

_ORBIT = Path(__file__).resolve().parent / 'orbit.py'
_spec = importlib.util.spec_from_file_location('orbit_server', _ORBIT)
_mod = importlib.util.module_from_spec(_spec)
sys.modules.setdefault('orbit_server', _mod)
_spec.loader.exec_module(_mod)
globals().update({name: getattr(_mod, name) for name in dir(_mod) if not name.startswith('_')})

if __name__ == '__main__':
    print('Aviso: server/compasso.py agora aponta para server/orbit.py.', file=sys.stderr)
    _mod.main()
