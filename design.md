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

Repo: https://github.com/jysnz/QCU2-WORLDS-CODE.git (reused from the World Championship code). Author for all entries: Jayson. Source: notebook "Program Commits" pages. 42 entries (hash `7ad9c61` appears twice in the deck).

| Date | Commit | Message |
| --- | --- | --- |
| 08/31/26 | `bccdab7` | Add PID tuner functionality and update motor group definitions: Robots: 15’’ robot, 24’’ robot, 15’’ dummy robot, 24’’ dummy robot |
| 08/31/26 | `0d24e50` | Add IMU status control for drivetrain correction in driversControl(): Robots: 15” robot, 24” robot, 15” dummy robot, 24” dummy robot |
| 09/03/26 | `60b9fe1` | Refactor functions and add intake motors; update autonomous behavior |
| 09/09/26 | `bb714ed` | Update motor configurations and enable IMU correction in driversControl() |
| 09/10/26 | `344bdb0` | Add lift control functionality and update motor definitions. |
| 09/10/26 | `5f9d203` | Enhance lift control logic with homing functionality and improved angle tracking |
| 09/10/26 | `41cd9e7` | Fix lift control direction during homing and adjust velocity handling |
| 09/10/26 | `0ab1761` | Add lift and flip control functionality; update motor definitions and project name. |
| 09/10/26 | `cab8478` | Enhance lift and bunch motor management with current limits and temperature monitoring in UI |
| 09/12/26 | `d86d67b` | Add homeLift function for lift homing and update main initialization |
| 09/13/26 | `3fa673` | Add Point Planner for on-robot autonomous control |
| 09/14/26 | `561f9c3` | Enhance Point Planner with speed control and mode switching for improved navigation |
| 09/14/26 | `ca431c2` | Refactor code structure for improved readability and maintainability |
| 09/15/26 | `254db70` | Refactor code structure for improved readability and maintainability |
| 09/15/26 | `7cff1d4` | Add path planner tool and generated path export functionality. |
| 09/15/26 | `3ef4e97` | Add waitUntilDone functionality to path planning and update related code |
| 09/15/26 | `f38fc41` | Initialize 15-inch experimental robot motor ports. |
| 09/15/26 | `88a77c8` | Add path.jerryio-style path drawing and lemlib route simulation to the planner |
| 09/15/26 | `215f3ee` | Add WASD driving functionality to path planner and remote touch |
| 09/16/26 | `674ecbe` | Add PID Tuner tool for real-time tuning and visualization |
| 09/18/26 | `253f425` | Add automatic PID tuner (P -\> D -\> I search) with dedicated laptop window |
| 09/18/26 | `3561fa6` | Auto tuner: judge every run on the manual tuner's 4-leg sweep |
| 10/17/26 | `7ad9c61` | Add three motors to a lift |
| 10/17/26 | `7ad9c61` | Change port |
| 10/17/26 | `98b4bb0` | Added initial codes to the 24” scrimmage bot |
| 10/17/26 | `f3157cd` | Added claw code to the 15” scrimmage robot. |
| 10/17/26 | `ddc49f0` | Added claw code to 24” robot |
| 10/19/26 | `9529345` | Add lift position limit and encoder initialization in driversControl(); |
| 10/19/26 | `0822252` | Implement claw control logic and set brake mode for claw motor |
| 10/20/26 | `eb0e19d` | Redesign brain screen thermal dashboard and add VEXNET switch |
| 10/22/26 | `8fde280` | Add lift travel limits and controller angle readout |
| 10/23/26 | `4c15d84` | Add homeLift function and liftBumper sensor for lift control |
| 10/23/26 | `59ece65` | Add upper lift travel limit and home position reset |
| 10/23/26 | `ad7f1e6` | Add one motor to intake and remove outtake function to the robot |
| 10/26/26 | `d06ffd8` | Add tracking wheels and debi motor config, fix NaN pose after IMU calibration |
| 10/28/26 | `a5b6202` | Add ODOM SETUP screen, inertial scale and sideways tracker fix |
| 10/28/26 | `6311129` | Added a new claw mechanism in the 15" scrimmage robot. |
| 10/28/26 | `703c127` | Replace claw motor with on/off pneumatic claw and claw2 on the A button |
| 10/29/26 | `ab606b6` | Tuned the PID controller of the 15-inch scrimmage robot. |
| 11/04/26 | `ade926c` | Implement holdEndPosition function to maintain |
| 11/04/26 | `a0870d6` | Refactor path planner to make it look like path jerry io in terms of functionalities |
| 11/04/26 | `f5ada8f` | Tuned the 24 inch robot for scrimmage (PID and Odom) |

Related repo noted in the deck: https://github.com/jysnz/VEXNet

## 8. Innovative Award aspect

Three VEX Vision Sensors run simultaneously, aggregating data to find whether an object is left, right or centered. A closed-loop drivetrain rotates until it is within a central threshold, then fine-adjusts. Documented on notebook pages 114 and 136-138.
