export default {
  id: "pen",
  title: "Pen tool tracing",
  short: "Pen tool",
  icon: "pen",
  blurb: "Learn the pen tool through browser drills, then recreate the shapes in real vector software.",
  docs: [
    {
      id: "glance",
      title: "Module at a glance",
      blocks: [
        {
          table: {
            head: ["Item", "Details"],
            rows: [
              ["Course", "ICT-VG4 Software Applications and Multimedia Arts (3 units; 2 hrs lecture + 3 hrs laboratory per week)"],
              ["Where it fits", "Week 5 (Vector Graphics and Illustration) of the Teaching and Learning Plan"],
              ["Module time", "1.5 to 2 weeks: roughly 3 hrs lecture + 5–6 hrs laboratory"],
              ["Course outcomes served", "CO2 (apply multimedia software tools), CO3 (design presentations that communicate clearly)"],
              ["Major output feeding into", "Vector Graphic Design Output and Final Multimedia Project"],
              ["Software required", "Adobe Illustrator (primary). Affinity Designer, CorelDRAW, or Inkscape also accepted."],
              ["Website drills", "VGRAPHIQ Pen Tool stages (inspired by The Bézier Game at method.ac)"],
            ],
          },
        },
      ],
    },
    {
      id: "works",
      title: "How this module works",
      blocks: [
        "VGRAPHIQ does not stop at fun drills. The module uses a three-layer approach so you build muscle memory first, then prove the skill in real design software. The games train your hand and eye. The transfer tasks force you to apply the same control inside the software you will use for NC III and future design work. The real project proves you can produce a clean, editable file, not just a high score.",
        {
          table: {
            head: ["Layer", "What you do", "Where it happens"],
            rows: [
              ["1. Game / Drill", "Play progressive Pen Tool stages with node limits. Focus on economy of points, handle control, and keyboard shortcuts.", "VGRAPHIQ website (inspired by The Bézier Game at method.ac)"],
              ["2. Transfer", "Recreate the same shapes in actual software using downloadable practice files. Match or beat your drill node count.", "Adobe Illustrator, Affinity Designer, CorelDRAW, or Inkscape"],
              ["3. Real project", "Trace a simple logo-style icon or letterform set entirely in software. Submit the real vector file + short reflection.", "Adobe Illustrator (or accepted equivalent) + VGRAPHIQ submission"],
            ],
          },
        },
        "**Why we still require real software**",
        "Browser drills are excellent for isolated practice, but TESDA NC III and professional work require actual vector files with proper layers, closed paths, and clean geometry. Auto-trace and game environments cannot fully replace the experience of building and revising paths in Illustrator or Affinity. That is why every major skill in this module ends with a file you create yourself.",
        "**Recommended warm-up: The Bézier Game**",
        "Before or between VGRAPHIQ stages, you may also practice on The Bézier Game (https://bezier.method.ac). It uses the same principles: limited nodes, progressive difficulty, Shift to constrain angles, and Alt/Option to unlink handles. Treat it as extra drilling, not as a substitute for the Transfer and Real project layers.",
      ],
    },
    {
      id: "tesda",
      title: "TESDA alignment",
      blocks: [
        "This module builds the vector-construction foundation required by Visual Graphic Design NC III. Statements below come from the Training Regulations (Version 01, amended February 27, 2018).",
        {
          table: {
            head: ["TESDA unit", "Performance criteria this module supports", "What the learner does here"],
            rows: [
              ["Develop designs for a logo (ICT216313)", "3.2 Different sketches and design style experimentation are explored. 3.6 Visual design and communication elements are incorporated. 4.2 Adjustments are made to produce final specifications. 5.2 Final revisions of the logo design are adjusted.", "Creates clean, economical vector paths; revises after comparison with a model; produces editable AI/SVG files."],
              ["Develop designs for print media (ICT216314)", "3.3 Different print or graphic design style options are explored. 3.6 All elements created are organized on comprehensive layouts.", "Produces accurate vector shapes ready for print layouts without cleanup."],
            ],
            wide: true,
          },
        },
      ],
    },
    {
      id: "outcomes",
      title: "Learning outcomes",
      blocks: [
        "At the end of this module, you should be able to:",
        {
          ol: [
            "Identify the main parts of a vector path (anchor points, direction handles, segments) and explain what each does. (CO2)",
            "Place corner and smooth points accurately and convert one type into another using keyboard modifiers. (CO2)",
            "Trace simple geometric shapes and moderately complex forms using the fewest points that still describe the shape. (CO2)",
            "Transfer skills from browser drills into Adobe Illustrator (or equivalent) and produce clean, editable files. (CO2)",
            "Compare a student path with a model, diagnose problems, revise the work, and submit a real vector file. (CO2, CO3)",
          ],
        },
      ],
    },
  ],
  lessons: [
    {
      id: "l1",
      title: "The pen tool and straight paths",
      short: "Straight paths",
      steps: [
        {
          id: "read",
          title: "Learn",
          slides: [
            {
              title: "Lesson objectives",
              blocks: [
                "By the end of this lesson, you should be able to:",
                {
                  list: [
                    "Name the three main parts of a vector path and state what each controls.",
                    "Place only corner points to create closed geometric shapes.",
                    "Close a path correctly and check that it is ready for fill.",
                    "Use Shift to constrain lines to horizontal, vertical, or 45-degree angles.",
                  ],
                },
                { terms: ["Anchor point", "Direction handle", "Path segment", "Corner point", "Closed path", "Open path", "Node economy"] },
              ],
            },
            {
              title: "The three parts of a path",
              heading: "Anchor point",
              blocks: [
                "A coordinate node (also called a vertex or point) that pins a path in space. It defines where a path starts, turns, ends, or changes curvature.",
                { note: ["What it controls", "Where the path changes direction or continues"] },
              ],
              visual: { d: "anchor-point" },
            },
            {
              title: "The three parts of a path",
              heading: "Direction handle",
              blocks: [
                "The tangent lever (and its direction line) extending from an anchor point. It controls the angle (direction) and length (pull/steepness) of a Bézier curve.",
                { note: ["What it controls", "The curve of the segment leaving that point"] },
              ],
              visual: { d: "direction-handle" },
            },
            {
              title: "The three parts of a path",
              heading: "Path segment",
              blocks: [
                "The line or curve connecting two adjacent anchor points. Can be straight (linear) or curved (Bézier).",
                { note: ["What it controls", "The visible edge of the shape"] },
              ],
              visual: { d: "path-segment" },
            },
            {
              title: "Types and states of a path",
              heading: "Corner point",
              blocks: [
                "An anchor point where the incoming and outgoing directions break sharply. It creates angles, spikes, or creases; handles can move independently (or be absent).",
              ],
              visual: { d: "corner-point" },
            },
            {
              title: "Types and states of a path",
              heading: "Open path",
              blocks: [
                "A path whose start and end anchor points are not connected. It acts like a stroke, line, or ribbon (e.g., a wave, underline, or bracket).",
              ],
              visual: { d: "open-path" },
            },
            {
              title: "Types and states of a path",
              heading: "Closed path",
              blocks: [
                "A path whose last anchor point connects back to the first anchor point. Forms a continuous boundary that can hold an interior fill (e.g., a circle, shield, or letterform).",
              ],
              visual: { d: "closed-path" },
            },
            {
              title: "Node economy",
              blocks: [
                "The discipline of using the fewest anchor points needed to describe a shape cleanly. By doing this, it keeps curves smooth, reduces bumps or kinks, and makes editing and scaling easier.",
              ],
              visual: { d: "node-economy" },
            },
          ],
        },
        { id: "drill", title: "Drill", name: "Straight path stages", text: "Five Bézier levels using corner points only.", href: "#/play/bezier/1" },
        {
          id: "transfer",
          title: "Transfer",
          name: "Straight paths",
          blocks: [
            "Download Practice File 01 (Straight Paths). Open it in Adobe Illustrator or Affinity.",
            "Recreate the elements given using only corner points.",
          ],
          file: "practice/01-straight-paths.svg",
          saveAs: "Lastname_StraightPaths.ai",
          accept: ".ai,.svg,.afdesign,.cdr,.pdf",
        },
        {
          id: "check",
          title: "Self check",
          questions: [
            {
              q: "A coordinate node (also called a vertex or point) that pins a path in space. It defines where a path starts, turns, ends, or changes curvature.",
              options: ["Path segment", "Anchor point", "Direction handle"],
              answer: 1,
            },
            {
              q: "What is this?",
              visual: { d: "corner-point", still: true },
              options: ["Open path", "Closed path", "Corner point"],
              answer: 2,
            },
            {
              q: "The discipline of using the fewest anchor points needed to describe a shape cleanly.",
              options: ["Path segment", "Closed path", "Node economy"],
              answer: 2,
            },
          ],
        },
      ],
    },
    {
      id: "l2",
      title: "Curves and direction handles",
      short: "Curves and handles",
      steps: [
        {
          id: "read",
          title: "Learn",
          slides: [
            {
              title: "Lesson objectives",
              blocks: [
                "By the end of this lesson, you should be able to:",
                {
                  list: [
                    "Create smooth points by clicking and dragging.",
                    "Adjust handle length and angle to control curve shape.",
                    "Convert a smooth point into a corner point with Alt/Option.",
                    "Place points at the extremes of a curve.",
                  ],
                },
                { terms: ["Smooth point", "Corner point", "Combination point", "Bézier curve", "Handle length", "Extreme point", "Unlink handles"] },
              ],
            },
            {
              title: "Pen tool and curve terms",
              heading: "Smooth point",
              blocks: [
                "An anchor point with two linked direction handles that always move together like a seesaw on a straight line. Moving or stretching one handle automatically rotates the other to keep the curve flowing seamlessly without any sharp bumps or kinks.",
              ],
              visual: { d: "smooth-point" },
            },
            {
              title: "Pen tool and curve terms",
              heading: "Corner point",
              blocks: [
                "An anchor point where a path abruptly changes direction to form a sharp angle. A basic corner point has no direction handles at all (for straight lines), though a curved corner point can have two handles that point in completely different directions.",
              ],
              visual: { d: "curved-corner" },
            },
            {
              title: "Pen tool and curve terms",
              heading: "Combination point",
              blocks: [
                "A hybrid anchor point that sits directly between a straight path segment on one side and a curved path segment on the other. It has only one direction handle extending toward the curved side.",
              ],
              visual: { d: "combination-point" },
            },
            {
              title: "Pen tool and curve terms",
              heading: "Bézier curve",
              blocks: [
                "The mathematically smooth, scalable curve generated between two anchor points and shaped by their direction handles. No matter how far you zoom in, a Bézier curve stays perfectly crisp because it is defined by math rather than pixels.",
              ],
              visual: { d: "bezier-curve" },
            },
            {
              title: "Pen tool and curve terms",
              heading: "Handle length",
              blocks: [
                "The distance from an anchor point out to the tip of its direction handle. Longer handles pull the curve further out for a wider, softer arc; shorter handles keep the curve tight and close to the anchor point. (A good rule of thumb is to keep each handle about one-third the length of the curve segment.)",
              ],
              visual: { d: "handle-length" },
            },
            {
              title: "Pen tool and curve terms",
              heading: "Extreme point (extrema)",
              blocks: [
                "The exact top, bottom, leftmost, or rightmost peak of a curve where the direction handles sit completely horizontal or vertical (holding Shift while dragging). Placing anchor points at extreme points gives you the smoothest curves and the cleanest node economy.",
              ],
              visual: { d: "extreme-point" },
            },
            {
              title: "Pen tool and curve terms",
              heading: "Unlink handles (break handles)",
              blocks: [
                "The action of disconnecting the two direction handles on a smooth point so they move independently instead of staying locked in a straight line. In Adobe Illustrator and Affinity Designer, you do this by holding Alt (Windows) / Option (Mac) while dragging one handle. It is essential for creating sharp V-shaped cusps between two curves (like the bottom of a heart or the wave tips in Practice 02).",
              ],
              visual: { d: "unlink-handles" },
            },
            {
              title: "Essential keyboard shortcuts",
              blocks: [
                {
                  table: {
                    head: ["Action", "Shortcut (Windows / Mac)"],
                    rows: [
                      ["Pen tool", "P"],
                      ["Direct selection tool", "A"],
                      ["Constrain angle", "Hold Shift while clicking or dragging"],
                      ["Unlink / break handles", "Hold Alt (Windows) or Option (Mac) while dragging a handle"],
                      ["Move a point while drawing", "Hold Ctrl (Windows) or Command (Mac)"],
                      ["Undo", "Ctrl+Z / Command+Z"],
                    ],
                  },
                },
              ],
            },
          ],
        },
        { id: "drill", title: "Drill", name: "Curves stages", text: "Three Bézier levels that need smooth points and handles.", href: "#/play/bezier/6" },
        {
          id: "transfer",
          title: "Transfer",
          name: "Curves",
          blocks: [
            "Download Practice File 02 (Curves). Open it in Illustrator (or equivalent). Recreate each shape.",
            "After finishing, reduce the opacity of your path and overlay the model. Revise until your node count is close to the model.",
          ],
          file: "practice/02-curves.svg",
          saveAs: "Lastname_Curves.ai",
          accept: ".ai,.svg,.afdesign,.cdr,.pdf",
        },
        {
          id: "check",
          title: "Self check",
          questions: [
            {
              q: "You want a continuous flowing curve. Should you use a corner point or a smooth point?",
              options: ["Smooth point", "Anchor point", "Combination point"],
              answer: 0,
            },
            {
              q: "What is this?",
              visual: { d: "unlink-handles", still: true },
              options: ["Bézier curve", "Handle length", "Unlink handles"],
              answer: 2,
            },
            {
              q: "The mathematically smooth, scalable curve generated between two anchor points and shaped by their direction handles.",
              options: ["Bézier curve", "Handle length", "Unlink handles"],
              answer: 0,
            },
          ],
        },
      ],
    },
    {
      id: "l3",
      title: "Tracing icons and letterforms",
      short: "Icons and letterforms",
      steps: [
        {
          id: "read",
          title: "Learn",
          slides: [
            {
              title: "Lesson objectives",
              blocks: [
                "By the end of this lesson, you should be able to:",
                {
                  list: [
                    "Trace simple logo-style icons with clean, economical paths.",
                    "Trace basic uppercase letterforms that mix straight and curved segments.",
                    "Submit a real vector file created in Illustrator or equivalent.",
                  ],
                },
              ],
            },
            {
              title: "Common problems and quick fixes",
              blocks: [
                {
                  table: {
                    head: ["Problem", "Likely cause and fix"],
                    rows: [
                      ["Bumpy or wavy curve", "Handles too long or pointing inconsistently. Shorten and align them."],
                      ["Too many points", "Points placed in the middle of arcs. Delete extras and rely on longer, well-aimed handles."],
                      ["Sharp corner where a curve is wanted", "A corner point was used. Convert it to a smooth point and pull out handles."],
                      ["Gap or fill leaking", "Path is open or points do not meet. Close the path carefully."],
                    ],
                  },
                },
              ],
            },
          ],
        },
        { id: "drill", title: "Drill", name: "Icons and letterforms", text: "The last two Bézier levels: a letter A and an apple.", href: "#/play/bezier/9" },
        {
          id: "transfer",
          title: "Transfer",
          name: "Icons and letterforms",
          blocks: [
            "Choose one simple logo-style concept (a provided reference image or a basic mark of your own). Trace it entirely in Adobe Illustrator or Affinity.",
            "The path must be closed, economical, and ready for color and further refinement. Also save a PNG preview of the finished tracing.",
          ],
          file: "practice/03-icons-letterforms.svg",
          saveAs: "Lastname_Logo.ai",
          accept: ".ai,.svg,.afdesign,.cdr,.pdf,.png",
        },
        {
          id: "reflect",
          title: "Reflection",
          q: "Which shape or curve frustrated you the most today, and what small adjustment finally made your handles click?",
        },
      ],
    },
  ],
};
