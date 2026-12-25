# The Kura Reef paper

`main.tex` is the source, `main.pdf` the result (PDFs are ignored by git).

From the repository root, after `npm ci`:

```sh
node paper/experiments/experiments.mjs           # all 611 runs, about 7 minutes on 16 cores
node paper/experiments/experiments.mjs light     # or only some groups
node paper/experiments/figures.mjs               # sprites, snapshot and plot data
node paper/experiments/tables.mjs                # LaTeX tables
```

Then, in `paper/`: `pdflatex main`, `bibtex main`, `pdflatex main` twice, and `./package.sh`
to pack `arxiv.tar.gz`. Numbers quoted in the text are typed by hand: check them after new runs.
