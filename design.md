# QCU1 Design

Design reference derived from the QCU1 VEX U *Override* season engineering notebook (Google Slides, "QCU1", v5.1). It covers the notebook's visual/structural design system and the program commit history logged in it.

## 1. Purpose

The notebook is the team's daily log for the VEX U Override season. It records how ideas evolved through testing, redesign and problem-solving to the final build. The design goal is that judges can trace any decision at a glance.

## 2. Typography

| Role | Spec |
| --- | --- |
| Font family | **Lexend** |
| Page header (topic/component) | 25-35 pt |
| Subtitle / section header | 14-16 pt |
| Body text | 11-13 pt |

- **Bullet points**: main ideas, key details, important notes.
- **Bold text**: key technical terms, status updates, metrics, targeted components.
- **Callout boxes**: critical design alerts, safety notices, constraints, team reminders.

## 3. Page layout

- **Header**: states the primary topic/component of the page.
- **Standard footer**: Project Title, Author Name, Date, sequential Page Number (on every page).
- **Phase marker**: a color-coded rectangle on the page side shows the current Engineering Design Process phase.
- **Meta fields**: Author(s), date (MM/DD/YY), page number, "Verified by", "Additional Notes / Acknowledgments".
- **Navigation**: "Click here to go back to the table of contents" link on pages.
- **Media**: every CAD render, diagram and photo carries a date, author/photographer name and short caption; image revisions, citations/references and blank-space cross-outs are tracked.

## 4. Engineering Design Process (6-phase loop)

1. Define - criteria, problem, team analysis
2. Brainstorm - sketches, CAD, building attempts, prototyping, research
3. Select - decision matrix, "WHY" analysis, final vote, comparison chart, sketch/CAD plan
4. Build - materials list, build steps, final build
5. Program - program logs and commits
6. Test - target, procedure, conditions, passing criteria, data, analysis, conclusion

Test results feed back into Define/Brainstorm. The selected final design is highlighted with a select color.

## 5. Notebook color-coded guide (separate from the EDP cycle)

| Color | Section | Meaning |
| --- | --- | --- |
| Pink | Scrimmage Bot | Test bots for practice defense and stress-testing |
| Burgundy | Scrimmage Log | Match outcomes, strategy performance, fixes |
| Teal | Strategy Log | Match strategies, autonomous routes, alliance tactics |
| Navy Blue | Tournament Log | Official scores, alliance data, event performance |
| Brown | General Info | Season goals, reflections, extra notes |

(The deck does not give hex values; pick them when implementing.)

## 6. Programming stack (Program Logs)

C++ on PROS with LemLib (odometry, move-to-point, turn-to-heading, Pure Pursuit); Python for laptop-side helper scripts; Make/JSON for PROS config. Position tracking started as IMU + drive encoders and moved to tracking wheels + IMU (10/26/26).

## 7. Program commits

Source: the `jysnz/QCU2-WORLDS-CODE` repo (https://github.com/jysnz/QCU2-WORLDS-CODE), read from `git log --all` (every branch, oldest first). 222 commits, 2026-03-08 to 2026-12-05. The notebook's "Program Commits" pages log a subset of these (42 entries, 08/31/26-11/04/26).

| Date | Commit | Author | Message |
| --- | --- | --- | --- |
| 2026-03-08 | `d6ff85f` | Jayson Dela Cruz | Initial commit |
| 2026-03-12 | `2ae07ab` | Jayson Dela Cruz | Refactor motor configurations and improve drive control logic |
| 2026-03-12 | `9315154` | Jayson Dela Cruz | Before real time pid tuning |
| 2026-03-16 | `bba0cb2` | Jayson Dela Cruz | Refactor code structure and modularize functionality |
| 2026-03-17 | `02df1ef` | Jayson Dela Cruz | Add vision sensor functionality and implement goal alignment logic |
| 2026-03-17 | `5f60316` | Jayson Dela Cruz | Refactor functions and improve intake task |
| 2026-03-17 | `c6d8f85` | Jayson Dela Cruz | Implement IMU heading correction for straight driving in catapult control |
| 2026-03-17 | `99bde95` | Jayson Dela Cruz | Add parkingtest routine and update runAutonomous to use it |
| 2026-03-18 | `42aff04` | Jayson Dela Cruz | Update runAutonomous to execute the test routine instead of parkingtest |
| 2026-03-24 | `57e320a` | Jayson Dela Cruz | Implement an custom intake function that the intake will spin negative when firing the catapult. And if it will go back to starting position the intake will spin positive |
| 2026-03-24 | `e1be8dc` | Jayson Dela Cruz | Implement an custom intake function that the intake will spin negative when firing the catapult. And if it will go back to starting position the intake will spin positive |
| 2026-03-25 | `5e8e18d` | Jayson Dela Cruz | Add gate motor definition and integrate gate control in catapult functions |
| 2026-03-27 | `fd1bba0` | Jayson Dela Cruz | Refactor motor definitions and update gate control logic in autonomous routines |
| 2026-03-27 | `1faed31` | Jayson Dela Cruz | Refactor catapult and intake logic for improved readability and functionality |
| 2026-03-27 | `be15b23` | Jayson Dela Cruz | Add skills routine and new robot functions for enhanced autonomous capabilities |
| 2026-03-27 | `948d258` | Jayson Dela Cruz | Add descoreDownMiddle function and adjust descoreDown position for improved functionality |
| 2026-03-27 | `6d194ee` | Jayson Dela Cruz | Before arc |
| 2026-03-28 | `606bc31` | Jayson Dela Cruz | Add curve function for obstacle navigation and update matchloadUp position |
| 2026-03-28 | `d523df9` | Jayson Dela Cruz | Fix typo in motor variable name from 'discore' to 'descore' in motors.hpp, functions.cpp, and main.cpp |
| 2026-03-28 | `386c86b` | Jayson Dela Cruz | Refactor motors and autonomous functions for improved functionality and remove unused vision code |
| 2026-03-28 | `5e31402` | Jayson Dela Cruz | Complete drivers control function |
| 2026-03-28 | `063521c` | Jayson Dela Cruz | Refactor autonomous routines and add persistence functionality for motor positions |
| 2026-03-31 | `3cc78c5` | Jayson Dela Cruz | Add delay function and adjust catapult firing position; update controller settings |
| 2026-03-31 | `f5fe9dc` | Jayson Dela Cruz | Update outtakeBlock function to accept speed parameter; modify autonomous routine for improved functionality |
| 2026-04-06 | `b2a1f70` | Jayson Dela Cruz | Refactor twoVtwo function into two separate routines for improved clarity; add gate control and movement logic |
| 2026-04-06 | `8f6587a` | Jayson Dela Cruz | Completed two variant of 2v2 autonomous |
| 2026-04-06 | `77c388e` | Jayson Dela Cruz | Partially tune IMU correction for drivers |
| 2026-04-06 | `aa9983e` | Jayson Dela Cruz | Remove redundant catapult shoot and intake block from skills routine for improved efficiency |
| 2026-04-06 | `b2aacb0` | Jayson Dela Cruz | Fix descore functions in arm states |
| 2026-04-06 | `936dd23` | Jayson Dela Cruz | Fix gate angle during arm angles |
| 2026-04-06 | `068ddb1` | Jayson Dela Cruz | Partially completed skills autonomous routine |
| 2026-04-06 | `6817eab` | Jayson Dela Cruz | Basta ewan ko ano nangyayari sa skills na to |
| 2026-04-07 | `0a449f4` | Jayson Dela Cruz | Enhance parking test routine and add new path data for improved navigation |
| 2026-04-07 | `f8da58c` | Jayson Dela Cruz | Seeing improvements for the curve |
| 2026-04-07 | `199e5c2` | Jayson Dela Cruz | Getting there for the curve |
| 2026-04-07 | `6f5e7d7` | Jayson Dela Cruz | Controls before abandoning curve |
| 2026-04-07 | `e41e7b4` | Jayson Dela Cruz | Completed 1/4 of skills autonomous |
| 2026-04-08 | `131e965` | Jayson Dela Cruz | Completed skills autonomous routine, but I will make the catapult_arm slow so it doesn't pop out |
| 2026-04-08 | `ed1092a` | Jayson Dela Cruz | Before lever decel |
| 2026-04-08 | `8981a8c` | Jayson Dela Cruz | Implemnted optional smooth catapult shoot |
| 2026-04-08 | `a24e204` | Jayson Dela Cruz | Fine tuned optional smooth lever |
| 2026-04-11 | `59546cb` | Jayson Dela Cruz | Before auton selector |
| 2026-04-11 | `e86ca02` | Jayson Dela Cruz | Fine tuned autonomous right |
| 2026-04-11 | `6876ef1` | Jayson Dela Cruz | Fine tuned twoVtwo left |
| 2026-04-11 | `b4bfe89` | Jayson Dela Cruz | Add a homing position to the matchload, so that during the start of the drivers control period the matchload will automatically go down regardless of the ending position at the end of the autonomous period |
| 2026-04-11 | `f70a95b` | Jayson Dela Cruz | Fine tuned two v two left and it is before the fine tuning of the intake function to deject ball if it stucks |
| 2026-04-11 | `4ac2d93` | Jayson Dela Cruz | Improve the intake function to deject ball when the lebver is not in starting position |
| 2026-04-11 | `590c202` | Jayson Dela Cruz | After scrim |
| 2026-04-13 | `0682c21` | Jayson Dela Cruz | Make the matchload homing asynchronous so that the drivetrain can during the matchload homing |
| 2026-04-13 | `3664fb5` | Jayson Dela Cruz | (Don't document this) Declare the matchloadHoming function in functions.hpp |
| 2026-04-13 | `f6178a5` | Jayson Dela Cruz | (Don't document this) Add an auton selector (Not tested) |
| 2026-04-13 | `1af1375` | Jayson Dela Cruz | Don't document this yet. Make the screen scrollable (Not tested) |
| 2026-04-13 | `ebd1960` | Jayson Dela Cruz | Implement new UI for motor temps and auton selector that used SD card for the storage for the auton |
| 2026-04-13 | `60a92f1` | Jayson Dela Cruz | Make the matchload homing only trigger when the driver tap the Y button |
| 2026-04-13 | `781cda4` | Jayson Dela Cruz | Add descore homing functionality and update startCatapultShoot parameters |
| 2026-04-13 | `b0ea33f` | Jayson Dela Cruz | Remove the matchloadHoming at the start of tne autonomous and change the project name |
| 2026-04-13 | `ff5e4f3` | Jayson Dela Cruz | Revert back the completed skills and refined the two v two autonomous routines |
| 2026-04-13 | `3ad5b37` | Jayson Dela Cruz | After scrim |
| 2026-04-14 | `fd4f84d` | Jayson Dela Cruz | Code before I do automatic starting of positions |
| 2026-04-14 | `150228f` | Jayson Dela Cruz | Commit before umuwi |
| 2026-04-15 | `23777bc` | Jayson Dela Cruz | Code before I fix the smooth lever shoot |
| 2026-04-15 | `915c8e8` | Jayson Dela Cruz | Commit before the symbolizer |
| 2026-04-16 | `0f8244a` | Jayson Dela Cruz | Working skillsV1, will refined it |
| 2026-04-16 | `8e35d2c` | Jayson Dela Cruz | Auton skills will refined more |
| 2026-04-16 | `17c77ff` | Jayson Dela Cruz | Refine skills |
| 2026-04-16 | `5e970b8` | Jayson Dela Cruz | Commit bago umuwi |
| 2026-04-17 | `fa181f2` | Jayson Dela Cruz | Commit before making the lever more smoother |
| 2026-04-17 | `7726dc5` | Jayson Dela Cruz | Perfect skills |
| 2026-04-17 | `66f83c6` | Jayson Dela Cruz | Make the matchload down run before the lever shoots so that when the cata jams, it will go intake again the dejected ball |
| 2026-04-18 | `0e4a657` | Jayson Dela Cruz | Improve the anti jam fucntion of lever |
| 2026-04-18 | `28d48d7` | Jayson Dela Cruz | commit before the mid goal calibration |
| 2026-04-18 | `e09ae31` | Jayson Dela Cruz | commit bago umuwi |
| 2026-04-20 | `5ed01d9` | Jayson Dela Cruz | Refined gate angle in midGoal state |
| 2026-04-20 | `025ec00` | Jayson Dela Cruz | Update project name and adjust upload slot; implement mid goal fire delay logic |
| 2026-04-21 | `002d1b5` | Jayson Dela Cruz | Update project name to 'catapult', adjust upload slot to 2, and modify gate movement logic |
| 2026-04-21 | `c7da112` | Jayson Dela Cruz | Fix catapult shoot logic to disable smooth shooting on button press |
| 2026-04-21 | `db23ecb` | Jayson Dela Cruz | Update project name to 'auton_selector', adjust upload slot to 3, and refine controller auton selection logic |
| 2026-04-21 | `b48b5d2` | Jayson Dela Cruz | Adjust gateOpen function to move gate to position 0 instead of -200 |
| 2026-04-21 | `c0e1272` | Jayson Dela Cruz | Refactor auton selection logic to improve controller display updates and remove touch input handling |
| 2026-04-21 | `c9aae9a` | Jayson Dela Cruz | Update twoVtwo routines for right side; adjust movement coordinates and heading direction. Add manual descore function in control logic. |
| 2026-04-21 | `8421222` | Jayson Dela Cruz | Add armGateHoming function and task for arm and gate positioning |
| 2026-04-22 | `d2408b6` | Jayson Dela Cruz | Refactor armGateHomingTask for improved motor homing sequence; streamline stall detection and position locking |
| 2026-04-24 | `45dca60` | Jayson Dela Cruz | Refactor armGateHomingTask; streamline gate homing process and remove redundant code |
| 2026-04-24 | `575f3d2` | Jayson Dela Cruz | Fix armGateHomingTask; reverse arm voltage for correct homing and add resting position adjustment |
| 2026-04-24 | `eab0dda` | Jayson Dela Cruz | There is a bug, the gate doesn't close when I fire the catapult. But I implemented almost all the homing functions except for descore |
| 2026-04-24 | `5e022c6` | Jayson Dela Cruz | Its okay now, the gate closes when firing a catapult but the angle of the arm is not sufficient |
| 2026-04-24 | `0fb8708` | Jayson Dela Cruz | Almost got the homing |
| 2026-04-24 | `6b50266` | Jayson Dela Cruz | commit bago matulog |
| 2026-04-25 | `68b53e4` | Jayson Dela Cruz | Almost done |
| 2026-04-25 | `0ee91de` | Jayson Dela Cruz | Implemented homing function for arm and gate |
| 2026-04-25 | `bb3a393` | Jayson Dela Cruz | completed but it has bugs |
| 2026-04-25 | `c495664` | Jayson Dela Cruz | Completed homing functions for all |
| 2026-04-25 | `7073287` | Jayson Dela Cruz | Before calibrating wall gldie |
| 2026-04-26 | `bf43d4a` | Jayson Dela Cruz | Implement curve functions in skills |
| 2026-04-26 | `5ca86dd` | Jayson Dela Cruz | Implemented curve drive in skills |
| 2026-08-30 | `c291d11` | Doreen Joy Sanchez | Add movement functions and update motor group definitions |
| 2026-08-31 | `bccdab7` | Doreen Joy Sanchez | Add PID tuner functionality and update motor group definitions |
| 2026-08-31 | `d213eca` | Doreen Joy Sanchez | Add test comment |
| 2026-08-31 | `c07eab8` | Doreen Joy Sanchez | Remove test comment from main.cpp |
| 2026-08-31 | `d86a7d6` | Jayson Dela Cruz | Add test comment back to main.cpp |
| 2026-08-31 | `bbabcaf` | Jayson Dela Cruz | Remove unnecessary comment from main.cpp |
| 2026-08-31 | `0d24e50` | Jayson Dela Cruz | Add IMU status control for drivetrain correction in catapultControl |
| 2026-09-02 | `30d53d1` | Jayson Dela Cruz | added initial codes for 15 inch robot |
| 2026-09-03 | `08aa4a3` | Jayson Dela Cruz | Add drivetrain motor direction test and update motor configurations |
| 2026-09-03 | `b4cc9f2` | Jayson Dela Cruz | Update project name to 24 and add initial implementation for thirty_sec function in autonomous.cpp |
| 2026-09-03 | `60b9fe1` | Jayson Dela Cruz | Refactor functions and add intake motors; update autonomous behavior |
| 2026-09-09 | `bb714ed` | Jayson Dela Cruz | Update motor configurations and enable IMU correction in jawheadControl |
| 2026-09-10 | `344bdb0` | Jayson Dela Cruz | Add lift control functionality and update motor definitions |
| 2026-09-10 | `5f9d203` | Jayson Dela Cruz | Enhance lift control logic with homing functionality and improved angle tracking |
| 2026-09-10 | `41cd9e7` | Jayson Dela Cruz | Fix lift control direction during homing and adjust velocity handling |
| 2026-09-10 | `0ab1761` | Jayson Dela Cruz | Add lift and flip control functionality; update motor definitions and project name |
| 2026-09-10 | `c346ef2` | Jayson Dela Cruz | Remove unused rotation sensor and clean up lift control logic |
| 2026-09-10 | `fca797c` | Jayson Dela Cruz | Refactor jawhead control logic for improved button handling and bunchArm movement |
| 2026-09-10 | `764891a` | Jayson Dela Cruz | Add testAllMotorDirections function and refactor motor direction testing |
| 2026-09-10 | `cab8478` | Jayson Dela Cruz | Enhance lift and bunch motor management with current limits and temperature monitoring in UI |
| 2026-09-10 | `cae66a4` | Jayson Dela Cruz | Refactor autonomous routines by simplifying movement commands and removing unused auton selector UI |
| 2026-09-11 | `d31c442` | Jayson Dela Cruz | Refactor autonomous routines and enhance PID tuner entry logic for improved responsiveness |
| 2026-09-13 | `53fa673` | Jayson Dela Cruz | Add Point Planner for on-robot autonomous control |
| 2026-09-14 | `561f9c3` | Jayson Dela Cruz | Enhance Point Planner with speed control and mode switching for improved navigation |
| 2026-09-14 | `ca431c2` | Jayson Dela Cruz | Refactor code structure for improved readability and maintainability |
| 2026-09-15 | `32a719e` | JusteenJamesTolentino | update |
| 2026-09-15 | `254db70` | Jayson Dela Cruz | Refactor code structure for improved readability and maintainability |
| 2026-09-15 | `8491111` | Jayson Dela Cruz | Add lift motor control and update motor definitions for improved functionality |
| 2026-09-15 | `7cff1d4` | Jayson Dela Cruz | Add path planner tool and generated path export functionality |
| 2026-09-15 | `3ef4e97` | Jayson Dela Cruz | Add waitUntilDone functionality to path planning and update related code |
| 2026-09-15 | `2309e02` | Jayson Dela Cruz | Update path planning coordinates and add new plan configuration |
| 2026-09-15 | `f38fc41` | Jayson Dela Cruz | Refactor motor group definitions for improved clarity and consistency |
| 2026-09-15 | `88a77c8` | Jayson Dela Cruz | Refactor code structure for improved readability and maintainability |
| 2026-09-15 | `215f3ee` | Jayson Dela Cruz | Add WASD driving functionality to path planner and remote touch |
| 2026-09-16 | `674ecbe` | Jayson Dela Cruz | Add PID Tuner tool for real-time tuning and visualization |
| 2026-09-16 | `cc856d1` | Jayson Dela Cruz | feat: Enhance driver menu and PID tuner with robot pose functionality |
| 2026-09-16 | `515f6a8` | Jayson Dela Cruz | feat: Enhance driver menu and PID tuner with robot pose functionality |
| 2026-09-18 | `c14f6d0` | Jayson Dela Cruz | Add automatic PID tuner (P -> D -> I search) with dedicated laptop window |
| 2026-09-18 | `9848f10` | Jayson Dela Cruz | Restore the 24 robot's motor / IMU ports after cherry-picking the pose feature |
| 2026-09-18 | `3561fa6` | Jayson Dela Cruz | Auto tuner: judge every run on the manual tuner's 4-leg sweep |
| 2026-09-21 | `7aa4084` | Jayson Dela Cruz | Refactor code structure for improved readability and maintainability |
| 2026-09-21 | `e3a5a26` | Jayson Dela Cruz | Refactor motor definitions and remove unused functions for improved code clarity |
| 2026-10-15 | `9a7ba10` | Jayson Dela Cruz | Added vexnet |
| 2026-10-16 | `f609498` | Jayson Dela Cruz | Added vexnet to the system |
| 2026-10-17 | `bb09daa` | Jayson Dela Cruz | Reinitialize the ports |
| 2026-10-17 | `7ad9c61` | Jayson Dela Cruz | Add three motors to a lift |
| 2026-10-17 | `8f9c5ff` | Jayson Dela Cruz | added vexnet |
| 2026-10-17 | `4063729` | Jayson Dela Cruz | Change port |
| 2026-10-17 | `98b4bb0` | Jayson Dela Cruz | Initial commit |
| 2026-10-17 | `f3157cd` | Jayson Dela Cruz | Add claw |
| 2026-10-17 | `ddc49f0` | Jayson Dela Cruz | Added claw code |
| 2026-10-17 | `ec83ce1` | Jayson Dela Cruz | change the controller button for claw |
| 2026-10-19 | `48b0ebd` | Jayson Dela Cruz | Refactor motor control: replace intake1 with arm and update related functions |
| 2026-10-19 | `9529345` | Jayson Dela Cruz | Add lift position limit and encoder initialization in jawheadControl |
| 2026-10-19 | `0822252` | Jayson Dela Cruz | Implement claw control logic and set brake mode for claw motor |
| 2026-10-19 | `af83336` | Jayson Dela Cruz | Add VEXNET field control library and associated scripts |
| 2026-10-19 | `e84f523` | Jayson Dela Cruz | Add VEXNET field control library and associated scripts |
| 2026-10-19 | `0171810` | Jayson Dela Cruz | Disable VEXNET field control during initialization |
| 2026-10-19 | `b445e08` | Jayson Dela Cruz | Initialize field control by setting VEXNET to false |
| 2026-10-19 | `60dbe7a` | Jayson Dela Cruz | Add field control initialization in the setup process |
| 2026-10-19 | `d733186` | Jayson Dela Cruz | Add field control initialization and include fieldctl header |
| 2026-10-19 | `045ece4` | Jayson Dela Cruz | Disable VEXNET field control during initialization |
| 2026-10-20 | `eb0e19d` | Jayson Dela Cruz | Redesign brain screen thermal dashboard and add VEXNET switch |
| 2026-10-20 | `5e75885` | Jayson Dela Cruz | Redesign brain screen thermal dashboard and add VEXNET switch |
| 2026-10-20 | `420f762` | Jayson Dela Cruz | Refactor code structure for improved readability and maintainability |
| 2026-10-22 | `8fde280` | Jayson Dela Cruz | Add lift travel limits and controller angle readout |
| 2026-10-23 | `4c15d84` | Jayson Dela Cruz | Add homeLift function and liftBumper sensor for lift control |
| 2026-10-23 | `59ece65` | Jayson Dela Cruz | Add upper lift travel limit and home position reset in jawheadControl |
| 2026-10-23 | `ad7f1e6` | Jayson Dela Cruz | Add one motor to intake and remove outtake function to the robot |
| 2026-10-26 | `d06ffd8` | Jayson Dela Cruz | Add tracking wheels and debi motor config, fix NaN pose after IMU calibration |
| 2026-10-26 | `e6b2dbe` | Jayson Dela Cruz | Update project name to 'debicalibration' in project configuration |
| 2026-10-28 | `a5b6202` | Jayson Dela Cruz | Add ODOM SETUP screen, inertial scale and sideways tracker fix |
| 2026-10-28 | `6311129` | Jayson Dela Cruz | Added new claw mechanism in 15" scrimmage robot. |
| 2026-10-28 | `703c127` | Jayson Dela Cruz | Replace claw motor with on/off pneumatic claw and claw2 on the A button |
| 2026-10-29 | `41aa0d0` | Jayson Dela Cruz | Update distance diagnostics and sensor integration; modify lateral sweep parameters and enhance autonomous driving routines |
| 2026-10-29 | `50c36b3` | Jayson Dela Cruz | Replace A button with UP button for claw control |
| 2026-10-29 | `ed1b62f` | Jayson Dela Cruz | Hold end pose after autonomous so a push is corrected |
| 2026-10-29 | `177b71a` | Jayson Dela Cruz | Add holdEndPosition function to maintain robot's final pose during autonomous period |
| 2026-10-29 | `ab606b6` | Jayson Dela Cruz | Use the tuned angular PID values from 15scrimcalibration |
| 2026-10-29 | `ade926c` | Jayson Dela Cruz | Implement holdEndPosition function to maintain robot's final pose during autonomous period |
| 2026-10-30 | `e27bb83` | Jayson Dela Cruz | Add scrimmageAutoAWP function and update holdEndPosition signature for autonomous control |
| 2026-10-30 | `a0870d6` | Jayson Dela Cruz | Refactor path planner to make it look like path jerry io in terms of functionalities |
| 2026-11-03 | `e0708ca` | Jayson Dela Cruz | Add early exit range visualization for moveToPoint and moveToPose |
| 2026-11-03 | `dd5b519` | Jayson Dela Cruz | Merge 15scrimcalibration into debi |
| 2026-11-03 | `a7b37bd` | Jayson Dela Cruz | Merge debi's calibration menu into axl |
| 2026-11-03 | `c360d6a` | Jayson Dela Cruz | Update drivetrain wheelbase to improve maneuverability |
| 2026-11-04 | `749d814` | Jayson Dela Cruz | Enable tracking wheels and update motor ports for improved odometry functionality |
| 2026-11-04 | `f5ada8f` | Jayson Dela Cruz | Tuned the 24 inch robot for scrimmage (PID and Odom) |
| 2026-11-04 | `9fa539a` | Jayson Dela Cruz | Implement tank drive mode in jawheadControl and correct motor group definitions |
| 2026-11-04 | `f68f7e5` | Jayson Dela Cruz | Add goal management and safe movement functions for improved navigation |
| 2026-11-08 | `faaf372` | Claude | Add pose reset to a known goal coordinate (Left button) |
| 2026-11-08 | `1b6aeb0` | Claude | Revert pose reset to goal coordinate (Left button) |
| 2026-11-11 | `7035242` | Jayson Dela Cruz | Add unit tests for planner logic and run analysis |
| 2026-11-11 | `d01caba` | Jayson Dela Cruz | Add run report for cancelled plan with detailed sensor and step analysis |
| 2026-11-11 | `acd6457` | Jayson Dela Cruz | Commit some changes |
| 2026-11-11 | `b1dee33` | Jayson Dela Cruz | Enhance pin detection reliability by requiring consecutive hits before closing claws |
| 2026-11-11 | `456c2c6` | Jayson Dela Cruz | Add run report files for plan execution with detailed sensor and event data |
| 2026-11-11 | `cb98234` | Jayson Dela Cruz | Add run report for plan execution with detailed sensor checks and step analysis |
| 2026-11-11 | `12ffc4a` | Jayson Dela Cruz | Add run report for plan execution with detailed sensor and movement analysis |
| 2026-11-12 | `e12e587` | Jayson Dela Cruz | Add run report for plan execution with detailed sensor checks and step analysis |
| 2026-11-12 | `8acf9c9` | Jayson Dela Cruz | Add unit tests for planner and run analysis, and update time calibration data |
| 2026-11-12 | `a03d138` | Jayson Dela Cruz | Merge debiVision into debi |
| 2026-11-12 | `c2808eb` | Jayson Dela Cruz | Add useVision / useIR parameters to goToPin |
| 2026-11-12 | `10f1a2d` | Jayson Dela Cruz | Add ratchet claw control functionality and update lift control methods |
| 2026-11-12 | `90e1458` | Jayson Dela Cruz | Refactor claw functionality and update dashboard to support single claw |
| 2026-11-12 | `ae0c2c7` | Jayson Dela Cruz | Refactor lift control logic to prevent blocking during driver control and clarify autonomous lift handling |
| 2026-11-12 | `6e87b7f` | Jayson Dela Cruz | Refactor claw control logic for improved responsiveness and reliability |
| 2026-11-20 | `15a6798` | Jayson Dela Cruz | Refactor lift control and simulation features |
| 2026-11-21 | `dda517e` | Jayson Dela Cruz | Add run report and odometry reset checks |
| 2026-11-21 | `0413522` | Jayson Dela Cruz | Add lift arm control and update motor group definitions |
| 2026-11-23 | `6b8c224` | Jayson Dela Cruz | Add run report for plan execution on 2026-11-23 |
| 2026-11-24 | `a13f765` | Jayson Dela Cruz | Refactor code structure for improved readability and maintainability |
| 2026-11-24 | `155bec0` | Jayson Dela Cruz | Add unit tests for planner logic and initial time calibration data |
| 2026-11-25 | `f913d56` | Jayson Dela Cruz | Add VexcomLink class for communication with V5 controller |
| 2026-11-26 | `1a55391` | Jayson Dela Cruz | Enhance lift tuning functionality and improve telemetry communication |
| 2026-12-01 | `0a1c165` | Jayson Dela Cruz | Fixed the shoot to goal function |
| 2026-12-02 | `7b2c6c6` | Jayson Dela Cruz | Add run report for plan execution on 2026-12-01, detailing sensor checks, step errors, and events |
| 2026-12-02 | `05b3ac2` | Jayson Dela Cruz | Refactor path planning and tuning configurations |
| 2026-12-02 | `870932e` | Jayson Dela Cruz | Add run report for plan execution with detailed sensor and odometry analysis |
| 2026-12-02 | `da39e07` | Jayson Dela Cruz | Add moveToPointHard: a path-holding drive that fights collisions |
| 2026-12-02 | `76999c2` | Jayson Dela Cruz | Enhance lift and arm control: add arm stall functionality and refine autonomous path planning |
| 2026-12-04 | `0e9f1c2` | Jayson Dela Cruz | Add run report and start poses configuration |
| 2026-12-04 | `ac5f78b` | Jayson Dela Cruz | Okay calibration and autonomous |
| 2026-12-05 | `d2148a9` | Jayson Dela Cruz | Refactor driver menu and add motor monitor functionality |
| 2026-12-05 | `1bb9ffb` | Jayson Dela Cruz | Add pros/screen.hpp include for screen functionality in lift tuning |
| 2026-12-05 | `77c28b4` | Jayson Dela Cruz | Refactor project configuration and enhance autonomous routines: update project name, adjust upload options, and refine skills and new route plans for improved performance. |
| 2026-12-05 | `43b2096` | Jayson Dela Cruz | Add plan runner and code planner implementation |

## 8. Innovative Award aspect

Three VEX Vision Sensors run simultaneously, aggregating data to find whether an object is left, right or centered. A closed-loop drivetrain rotates until it is within a central threshold, then fine-adjusts. Documented on notebook pages 114 and 136-138.
