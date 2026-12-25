#!/bin/sh
# Packs the sources for arXiv: ./package.sh  (run bibtex first so that main.bbl is up to date)
set -e
cd "$(dirname "$0")"
tar czf arxiv.tar.gz main.tex main.bbl refs.bib tables/*.tex data/*.dat figures/*.png
tar tzf arxiv.tar.gz | wc -l
