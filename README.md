# Personal-tracker
Personal tracker and planner for courses, playlists, books and projects. Runs locally, no AI, no accounts.

Run `start.bat` on Windows or `start.command` on macOS and keep the terminal open while you use the app.
Changes are saved to `data.json` automatically, and the previous version to `data.prev.json`.
If `data.json` isn't created automatically, add an empty `data.json` to the folder.

## The daily flow
1. **Capture**: new things go in the box at the top left (press `N` anywhere). They land in the Inbox, not in today.
2. **Sort the Inbox**: for each item choose Today, Pick day, Into a track, Later, or delete.
3. **Plan your day**: Today suggests sessions from the planner. Set your hours, untick what you won't do, press *Start my day*.
4. **Focus**: press *Start focus* (or `F`). A full-screen timer with the task's links, checklist and notes. Thoughts that pop up go in the *Park it* box.
5. **Wrap up**: see what got done, push leftovers to tomorrow or Later, and leave yourself a note.

## The planner
- Set the hours you can study each weekday in **Planner**.
- Each course, playlist, book or project is a **track** with an optional finish date and a priority.
- **Plan a course, playlist or book** turns a list into units:
  - *Paste a list*: one per line. Lengths like `12:34`, `1:02:03`, `45m` or `| 30` are read, and links are attached.
  - *Numbered*: e.g. Lecture 1 to 40.
  - *Book (by pages)*: paste the table of contents (page numbers at the end of each line are start pages), or give chapters and total pages. Set minutes per page.
- Each day it schedules pinned items and deadlines first, then enough of each track to stay on pace, then the rest by priority. Long units are split across days. It re-plans whenever something changes and warns when a track will be late.

## Links
Paste links anywhere: in the capture box, in a unit, or in the Links section (several at once, one per line). Links in notes are found automatically.
Local files (`C:\...\book.pdf` or `file:///...`) open through the local server. Programs and scripts are never opened.
