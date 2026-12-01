# Workflow notes: issue #1487

| Rule | What happened | Proposed change |
|---|---|---|
| `CLAUDE.md`, Workflow 1 («Spec change approved»), skill `grill-me` step 1 | The issue approved scenario lines by number (658, 806, 903). The new scenario, inserted before two of them in the same file, moved them to 819 and 916. The pull request must name the lines as they now stand, and the reviewer had to map them back. | Have an approval name each line by its scenario title and its text, with the number only as a hint («line 806 of «Eine Lieferung in den Tank … nach dem Heizprofil der ganzen Periode»: "900.00 450.00 50.00 % 225.00" becomes …»). |
