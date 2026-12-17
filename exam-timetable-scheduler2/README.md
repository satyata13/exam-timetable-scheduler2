# Exam Timetable Scheduler

A Design and Analysis of Algorithms project. It schedules exams with **Graph Coloring** and a **Greedy** strategy so
that no student has two exams in the same time slot.

## How to run

You need Python 3.9 or newer, and internet access the first time so Flask can be installed.

- **Mac or Linux:** open a terminal in this folder and run `sh run.sh`
- **Windows:** double-click `run.bat`

Then open <http://127.0.0.1:5050>. Stop the app with Ctrl+C.

If it says port 5050 is in use, stop the other app using that port and run it again.

## How the algorithm works

Each subject is a vertex, each pair of subjects that share a student is an edge, and each color is a time slot.
Neighbouring vertices must get different colors, so two exams with a common student never share a slot.

The steps are in `scheduler.py`:

1. `build_conflict_graph` compares every pair of subjects and builds an adjacency list.
2. `order_by_degree` sorts subjects by number of conflicts, highest first (Welsh-Powell order). Ties keep input order.
3. `greedy_coloring` gives each subject the smallest color that none of its neighbours uses.
4. `build_timetable` groups subjects by color, and each color becomes one slot.

The method is greedy because it fixes each subject's color immediately and never changes it.

## Using the app

- **Add Exams:** add, edit or remove exams, or use Clear All to remove every exam.
- **Manage Time Slots:** enter a day or date and any time, such as `9-10 AM`. Slot 1 is the first one you add.
- **Generate Timetable:** you need at least as many time slots as colors. If there are too few, the app says how
  many more to add.
- **Graph Coloring, Step by Step:** use Play, Back and Next to replay what the Python code did. The page shows the
  colored graph, the current line of the algorithm and the Greedy order.
- **Graph:** point to or tap a vertex or edge to see its conflict.

No database is used. Your exams and time slots stay in the browser tab and are cleared when you refresh or close it.

## Time complexity

V is the number of subjects, E the number of conflicts and S the number of students per subject.

| Step | Complexity |
|---|---|
| Building the graph | O(V² · S) |
| Sorting by degree | O(V log V) |
| Greedy coloring | O(V + E) |

Greedy coloring always gives a valid timetable, but it does not always use the fewest possible slots.
