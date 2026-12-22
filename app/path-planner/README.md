# Path Planner

The QCU Robotics website port of the map planner opened from the QCU VEX Driver Menu.

```powershell
npm.cmd ci
npm.cmd run dev
```

Run the commands from the website repository root and open http://localhost:3000/path-planner. Left-click or tap to add a curved waypoint. Right-click to add a straight waypoint or set an existing waypoint to Straight. Drag waypoints to move them, or edit their coordinates or heading in the sidebar. Shift-click deletes a waypoint.

The map uses the original 144 in VEX field image with the origin at the center, +X right, +Y up, and compass headings clockwise from +Y. The robot footprint starts at 17.25 in long by 13.25 in wide. Set the absolute X, Y, and heading in the Absolute start pose panel, or drag the S marker to move the start without changing its heading. The backward checkbox sets the direction of new movements.

**Simulate** previews the exported movements using the source planner’s differential-drive model and PID settings. The preview estimates motion and does not model contact or wheel slip. Use the timeline to scrub through the route.

**Export code** shows the current path as LemLib C++ calls for an existing calibrated `chassis`. Turns default to 2 seconds and drives default to 4 seconds. Select a movement to edit its LemLib parameters. Movements export synchronously by default. Enable Run asynchronously to allow the autonomous routine to continue while LemLib runs that movement. Swings use LemLib by default and can also use the QCU blocking swing helper. Copy the code into an autonomous routine or download it as a `.cpp` file.

Curve spacing is an advanced setting for smoothed curves. Smaller values generate more movement targets along the curve. Straight segments are unaffected.

Use **Files** to save an editable plan as JSON or load a saved plan. QCU2 JSON files with supported drivetrain movements can also be opened. Undo can restore the previous workspace after a load. The planner keeps a browser draft for seven days after the last edit.
