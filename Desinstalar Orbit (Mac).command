#!/bin/bash
# Dois cliques para desligar e remover o Orbit deste Mac. Os dados (~/Orbit/dados) continuam guardados.
cd "$(dirname "$0")" || exit 1
bash scripts/orbit-mac.sh desinstalar
echo
read -n 1 -s -r -p "Pressione qualquer tecla para fechar esta janela."
