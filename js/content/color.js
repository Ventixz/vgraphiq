export default {
  id: "color",
  title: "Color harmony",
  short: "Color harmony",
  icon: "wheel",
  blurb: "Learn color basics and harmony schemes through drills, then build a palette in real design software.",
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
              ["Where it fits", "Week 4 (Raster Graphics Editing) and Week 5 (Vector Graphics and Illustration) of the Teaching and Learning Plan"],
              ["Module time", "2 weeks: 4 hrs lecture + 6 hrs laboratory"],
              ["Course outcomes served", "CO1 (analyze multimedia elements), CO2 (apply multimedia software tools), CO3 (design presentations that communicate clearly to target audiences)"],
              ["Major output feeding into", "Digital Image Editing Output and Vector Graphic Design Output (items 1 and 2 of the Major Course Outputs)"],
              ["Software required", "Adobe Photoshop, Adobe Illustrator, CorelDRAW, or the free options GIMP, Krita, and Inkscape"],
              ["Website drills", "VGRAPHIQ Color Harmony stages (inspired by color.method.ac)"],
            ],
          },
        },
      ],
    },
    {
      id: "works",
      title: "How this module works",
      blocks: [
        "VGRAPHIQ does not stop at fun drills. The module uses a three-layer approach so you build muscle memory first, then prove the skill in real design software. The drills train your eye. The transfer tasks force you to apply the same judgment inside the software you will use for NC III. The real project proves you can produce a usable, documented palette, not just a correct answer in the browser.",
        {
          table: {
            head: ["Layer", "What you do", "Where it happens"],
            rows: [
              ["1. Game / Drill", "Complete progressive Color Harmony stages (identify schemes, fix broken palettes, build limited palettes under constraints).", "VGRAPHIQ website (inspired by color.method.ac)"],
              ["2. Transfer", "Apply the same color decisions inside real software using downloadable practice files.", "Adobe Photoshop / Illustrator (or accepted equivalent)"],
              ["3. Real project", "Create a complete color system for a simple logo or short layout from a client brief + short reflection.", "Real software + VGRAPHIQ submission"],
            ],
          },
        },
        "**Why we still require real software**",
        "Browser drills are excellent for isolated practice, but TESDA NC III and professional work require actual color systems that work in both RGB and CMYK, with proper swatches, contrast checking, and documentation. Game environments cannot fully replace the experience of building and revising palettes in Photoshop or Illustrator. That is why every major skill in this module ends with a file you create yourself.",
        "**Recommended warm-up: Color Method**",
        "Before or between VGRAPHIQ stages, you may also practice on color.method.ac (https://color.method.ac). It uses the same principles of recognizing and constructing harmonious relationships. Treat it as extra drilling, not as a substitute for the Transfer and Real project layers.",
      ],
    },
    {
      id: "tesda",
      title: "TESDA alignment",
      blocks: [
        "This module builds the color-related parts of the Visual Graphic Design NC III competencies. The statements below come from the Training Regulations (Version 01, amended February 27, 2018).",
        {
          table: {
            head: ["TESDA unit", "Performance criteria this module supports", "What the learner does here"],
            rows: [
              ["Develop designs for a logo (ICT216313)", "3.5 Color combinations are experimented to complement concept designs or follow the color specifications of the design brief. 4.3 Colors are enhanced and technically identified. 5.4–5.5 Final colors are applied and documented.", "Builds logo palettes from a brief, revises them after feedback, and records the color codes."],
              ["Develop designs for print media (ICT216314)", "2.3–2.4 Monitor calibration and color scheme organization. 3.8 Color combinations are experimented to complement concept designs.", "Sets up a calibrated workspace and organizes swatch palettes."],
              ["Develop designs for user interface (ICT216316)", "Learning outcomes related to web-safe and screen-ready colors.", "Converts a palette to web-safe and screen-ready values."],
            ],
            wide: true,
          },
        },
      ],
    },
  ],
  lessons: [
    {
      id: "l1",
      title: "Color basics",
      short: "Color basics",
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
                    "Define hue, saturation, brightness, tint, tone, and shade in your own words.",
                    "Classify a color as warm or cool and explain why the label depends on context.",
                    "Build a five-step value scale from one hue using tints, tones, and shades.",
                  ],
                },
                { terms: ["Hue", "Saturation", "Brightness (value)", "Tint", "Tone", "Shade", "Color temperature", "Simultaneous contrast", "Visual hierarchy"] },
              ],
            },
            {
              title: "The three properties of color",
              blocks: [
                {
                  list: [
                    "**Hue** is the color family: red, yellow, green, blue, and so on.",
                    "**Saturation** (chroma) is how pure or intense the hue is. A fully saturated red is vivid, while a grayish red is muted.",
                    "**Brightness** (value or lightness) is how light or dark the color is.",
                  ],
                },
                "Most software exposes these three directly as HSB or HSL sliders. Changing one property at a time is the fastest way to learn what each does.",
              ],
              visual: { d: "hsb" },
            },
            {
              title: "Tints, tones, and shades",
              blocks: [
                {
                  table: {
                    head: ["Variation", "How it is made", "Effect"],
                    rows: [
                      ["Tint", "Hue + white", "Softer, lighter, more pastel"],
                      ["Tone", "Hue + gray", "Quieter, more sophisticated"],
                      ["Shade", "Hue + black", "Darker, heavier, more serious"],
                    ],
                  },
                },
              ],
              visual: { d: "tints-tones-shades" },
            },
            {
              title: "Color temperature",
              blocks: [
                "Warm colors (red, orange, yellow) tend to feel energetic and appear to advance toward the viewer. Cool colors (blue, green, violet) tend to feel calm and appear to recede. Temperature is relative: a blue-green looks warm next to a deep blue.",
              ],
              visual: { d: "temperature" },
            },
            {
              title: "Color wheel",
              blocks: [
                "The traditional wheel has three primaries (red, yellow, blue), three secondaries (orange, green, violet), and six tertiaries (such as red-orange or blue-green). Digital tools such as Adobe Color use a wheel that blends the traditional and screen models, so a scheme can look slightly different between a paper wheel and software. Treat the wheel as a guide to relationships, and judge the final result with your eyes.",
              ],
              visual: { d: "wheel" },
            },
            {
              title: "Simultaneous contrast",
              blocks: [
                "Colors never appear alone. The same color looks different depending on what surrounds it. This effect is called **simultaneous contrast.**",
                {
                  list: [
                    "A mid-gray square looks lighter on a dark background and darker on a light background.",
                    "A small orange square on blue looks more vivid than the same orange on a tan background.",
                    "Two colors of similar brightness placed side by side can seem to shimmer or vibrate.",
                  ],
                },
                "**Design consequence.** Never approve a color on its swatch alone. Always view it next to the actual colors it will sit beside, at the actual size it will be used.",
              ],
              visual: { d: "simultaneous-contrast" },
            },
            {
              title: "Color and visual hierarchy",
              blocks: [
                "Viewers notice contrast first. Use these three levers to guide the eye:",
                {
                  ol: [
                    "**Saturation.** The most saturated element in a muted layout pulls attention first.",
                    "**Brightness.** A light element on a dark field (or the reverse) stands out.",
                    "**Temperature.** A warm spot in a cool layout reads as the focal point.",
                  ],
                },
                "If everything is saturated, bright, and warm, nothing stands out. Reserve the strongest treatment for one or two elements per page.",
              ],
              visual: { d: "hierarchy" },
            },
          ],
        },
        { id: "drill", title: "Drill", name: "Color match", text: "Five rounds: move hue, saturation and brightness until your color matches the target.", href: "#/play/color-match" },
        {
          id: "transfer",
          title: "Transfer",
          name: "Color basics",
          blocks: [
            "Download Practice File 04 (Color Basics). Open it in Adobe Photoshop, Illustrator, or your chosen equivalent. Complete the following:",
            {
              ol: [
                "Create a five-step value scale from one base hue (tint → base → tone → shade).",
                "Label each step with its approximate hex and HSB values.",
                "Place the same base color on both a light and a dark background to observe simultaneous contrast.",
              ],
            },
          ],
          file: "practice/04-color-basics.svg",
          saveAs: "Lastname_ColorBasics.psd",
          accept: ".psd,.ai,.svg,.afphoto,.afdesign,.kra,.xcf",
        },
        {
          id: "check",
          title: "Self check",
          questions: [
            {
              q: "A color is made by mixing a hue with gray. Is it a tint, a tone, or a shade?",
              options: ["A tone", "A shade", "Brightness"],
              answer: 0,
            },
            {
              q: "A pale pink and a deep maroon share the same hue. Which property differs most?",
              options: ["A tone", "A shade", "Brightness"],
              answer: 2,
            },
          ],
        },
      ],
    },
    {
      id: "l2",
      title: "Color harmony schemes",
      short: "Harmony schemes",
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
                    "Locate the six harmony schemes on a color wheel using angles.",
                    "Choose a scheme that fits a client brief and justify the choice.",
                    "Assign a palette to the 60-30-10 proportions.",
                  ],
                },
                { terms: ["Harmony", "Analogous", "Complementary", "Split-complementary", "Triadic", "Tetradic", "Dominant", "Accent", "Neutral"] },
              ],
            },
            {
              title: "What a harmony scheme is",
              blocks: [
                "A harmony scheme is a rule for choosing colors by their position on the wheel. The schemes below are starting points, not laws. Experienced designers adjust saturation and brightness until the result feels right.",
              ],
              visual: { d: "schemes" },
            },
            {
              title: "Monochromatic",
              blocks: [
                "A monochromatic color scheme uses only one color but varies its appearance through tints, tones, and shades. This creates a simple and unified design.",
                {
                  list: [
                    "**Wheel rule:** One hue, varied in tint, tone, and shade.",
                    "**Mood and best use:** Calm and unified. Good for corporate and minimalist work.",
                  ],
                },
              ],
              visual: { d: "palette", colors: ["#0B2545", "#13315C", "#134074", "#8DA9C4", "#EEF4ED"] },
            },
            {
              title: "Analogous",
              blocks: [
                "An analogous color scheme uses colors that are next to each other on the color wheel. These colors naturally blend together and create a smooth visual appearance.",
                {
                  list: [
                    "**Wheel rule:** 2 to 4 neighboring hues.",
                    "**Mood and best use:** Natural, comfortable, and flowing. Good for backgrounds and illustrations.",
                  ],
                },
              ],
              visual: { d: "palette", colors: ["#F6C945", "#F29E38", "#E8702A", "#D1462F", "#A62B2B"] },
            },
            {
              title: "Complementary",
              blocks: [
                "A complementary color scheme combines two colors that are directly opposite each other on the color wheel. This combination creates a strong contrast that makes elements stand out.",
                {
                  list: [
                    "**Wheel rule:** Two hues directly opposite each other.",
                    "**Mood and best use:** High contrast and energy. Good for calls to action and sports.",
                  ],
                },
              ],
              visual: { d: "palette", colors: ["#1F4E79", "#E8892B"] },
            },
            {
              title: "Split-complementary",
              blocks: [
                "A split-complementary color scheme uses one main color and two colors beside its direct opposite on the color wheel. It creates contrast while maintaining a softer and less intense appearance than a complementary scheme.",
                {
                  list: [
                    "**Wheel rule:** One hue plus the two neighbors of its complement.",
                    "**Mood and best use:** Strong contrast with less tension than a pure complementary scheme.",
                  ],
                },
              ],
              visual: { d: "palette", colors: ["#1F4E79", "#E8B923", "#D9532B"] },
            },
            {
              title: "Triadic",
              blocks: [
                "A triadic color scheme uses three colors that are evenly spaced around the color wheel. This combination creates variety while keeping the colors visually balanced.",
                {
                  list: [
                    "**Wheel rule:** Three hues evenly spaced (120° apart).",
                    "**Mood and best use:** Lively and balanced. Works well for playful or educational designs.",
                  ],
                },
              ],
              visual: { d: "palette", colors: ["#D7263D", "#F4C430", "#1B6CA8"] },
            },
            {
              title: "Tetradic (rectangle)",
              blocks: [
                "A tetradic color scheme uses four colors arranged into two complementary pairs on the color wheel. It offers more color variety but requires careful arrangement to maintain balance.",
                {
                  list: [
                    "**Wheel rule:** Two complementary pairs.",
                    "**Mood and best use:** Rich and varied, but hard to balance. Needs one dominant color.",
                    "**Quick tip:** Place the four colors by hand or use Adobe Color's \"Compound\" rule.",
                  ],
                },
              ],
              visual: { d: "palette", colors: ["#3EE0CF", "#7F3EE0", "#9FE03E", "#E03E9F"] },
            },
            {
              title: "How to build each scheme on the wheel",
              blocks: [
                {
                  ol: [
                    "**Choose a base hue.** Start by selecting your main color and placing it at 0° on the color wheel. This will serve as the starting point for choosing the other colors.",
                    "**Follow the fixed angles.** Each color harmony scheme has its own angle arrangement. These angles determine the positions of the additional colors around the wheel.",
                    "**Select the colors.** Choose the colors based on the required angles of your selected scheme. This helps create the intended color relationship and harmony.",
                  ],
                },
              ],
            },
            {
              title: "Monochromatic angles",
              blocks: [
                {
                  list: [
                    "**Angles:** 0° only",
                    "**Number of hues:** 1",
                    "**Description:** Uses only one base hue at 0°. Instead of adding different hues, designers create variations by changing the tint, tone, and shade of the same color.",
                  ],
                },
              ],
              visual: { d: "scheme-wheel", scheme: "monochromatic" },
            },
            {
              title: "Analogous angles",
              blocks: [
                {
                  list: [
                    "**Angles:** Neighboring angles",
                    "**Number of hues:** 2–5",
                    "**Description:** Uses colors positioned close to the base hue on the color wheel. The selected colors are next to each other, creating a smooth and natural combination.",
                  ],
                },
              ],
              visual: { d: "scheme-wheel", scheme: "analogous" },
            },
            {
              title: "Complementary angles",
              blocks: [
                {
                  list: [
                    "**Angles:** 180°",
                    "**Number of hues:** 2",
                    "**Description:** The second color is placed directly opposite the base hue, creating a strong contrast between the two colors.",
                  ],
                },
              ],
              visual: { d: "scheme-wheel", scheme: "complementary" },
            },
            {
              title: "Split-complementary angles",
              blocks: [
                {
                  list: [
                    "**Angles:** 150° and 210°",
                    "**Number of hues:** 3",
                    "**Description:** Uses the base hue and two colors positioned on either side of its complementary color. This creates contrast without being too intense.",
                  ],
                },
              ],
              visual: { d: "scheme-wheel", scheme: "split-complementary" },
            },
            {
              title: "Triadic angles",
              blocks: [
                {
                  list: [
                    "**Angles:** 120° and 240°",
                    "**Number of hues:** 3",
                    "**Description:** Uses three colors evenly distributed around the color wheel, with a 120° distance between each hue. This creates a colorful and balanced combination.",
                  ],
                },
              ],
              visual: { d: "scheme-wheel", scheme: "triadic" },
            },
            {
              title: "Tetradic (rectangle) angles",
              blocks: [
                {
                  list: [
                    "**Angles:** Two complementary pairs",
                    "**Number of hues:** 4",
                    "**Description:** Uses four colors arranged into two complementary pairs. The colors form a rectangular pattern on the wheel, providing more variety but requiring one dominant color for balance.",
                  ],
                },
              ],
              visual: { d: "scheme-wheel", scheme: "tetradic" },
            },
            {
              title: "The 60-30-10 guideline",
              blocks: [
                "A reliable way to keep any scheme under control is to assign proportions:",
                {
                  list: [
                    "**60%** dominant color (background and large areas)",
                    "**30%** secondary color (supporting shapes and sections)",
                    "**10%** accent color (buttons, highlights, key words)",
                  ],
                },
                "A complementary palette can look harsh at 50/50, but the same colors at 60/30/10 usually look intentional.",
              ],
              visual: { d: "ratio" },
            },
            {
              title: "Cool palette",
              blocks: [
                "**The TESDA print palettes.** The TR's Range of Variables lists four print palette combinations. The TR names them but does not define them, so the descriptions below are working definitions for this course.",
                "A cool palette uses colors commonly associated with coolness, such as blue, green, and violet, with neutral colors for support. These colors create a calm, clean, and professional appearance.",
                "**Typical use:** Health, technology, finance, and water-related brands.",
              ],
              visual: { d: "swatches", colors: ["#36558B", "#7C8954", "#4E7184", "#C6E4D8", "#7FB3C1", "#7F76A1", "#C6A8C4", "#E6D9EA", "#ECECEC"] },
            },
            {
              title: "Warm palette",
              blocks: [
                "A warm palette uses colors such as red, orange, yellow, and earth tones. These colors create an energetic, welcoming, and lively feeling that easily attracts attention.",
                "**Typical use:** Food advertisements, events, promotions, and community posters.",
              ],
              visual: { d: "swatches", colors: ["#B92C0E", "#F0D03F", "#EFB844", "#CC8D30", "#DEC29D", "#6B342D", "#F5F1E6", "#C16F57", "#F4C5B1"] },
            },
            {
              title: "Sweet palette",
              blocks: [
                "A sweet palette uses soft tints and pastel colors, such as light pink, mint green, and cream. These colors create a gentle, fresh, and pleasant appearance.",
                "**Typical use:** Bakeries, children's products, and invitations.",
              ],
              visual: { d: "swatches", colors: ["#E9CBF3", "#D7E8F6", "#FFFAC6", "#FBDCE4", "#CEF6E6"] },
            },
            {
              title: "Exotic palette",
              blocks: [
                "An exotic palette combines rich, saturated, and unexpected colors, such as deep teal, magenta, and gold. These colors create a bold, unique, luxurious, and eye-catching appearance.",
                "**Typical use:** Festivals, fashion, travel, and premium packaging.",
              ],
              visual: { d: "swatches", colors: ["#016187", "#E0057B", "#F8A406", "#8F0388", "#76C40E"] },
            },
            {
              title: "Choosing a scheme from the brief",
              blocks: [
                "A scheme is a tool, and the brief tells you which one to pick up.",
                {
                  table: {
                    head: ["If the brief asks for", "Try first", "Why"],
                    rows: [
                      ["A calm, professional, trustworthy look", "Monochromatic or analogous (cool)", "Low tension, easy to keep consistent"],
                      ["A strong call to action", "Complementary", "The accent pops against the dominant color"],
                      ["A friendly, playful look for children or school events", "Triadic with soft tints", "Variety without harshness"],
                      ["Natural, organic, or food-related feel", "Analogous (warm or earthy)", "Resembles colors found in nature"],
                      ["A premium or festival look", "Split-complementary or exotic palette", "Rich contrast with a clear dominant color"],
                      ["A brand that already has one fixed color", "Build outward from that color using any scheme", "The client's color becomes the base hue"],
                    ],
                    wide: true,
                  },
                },
              ],
            },
            {
              title: "Worked example: tarpaulin for a school intramurals",
              blocks: [
                "**Brief:** A tarpaulin for a Grade 10 intramurals opening.",
                "**Audience:** students and parents.",
                "**Mood:** energetic but readable from 10 meters away.",
                "**Output:** large-format print.",
                "**Decision:** Complementary scheme with a cool dominant color, because the poster needs both energy and legibility at a distance.",
                {
                  table: {
                    head: ["Role", "Share", "Color", "Hex"],
                    rows: [
                      ["Dominant (background)", "60%", "Deep blue", "#1F4E79"],
                      ["Secondary (shapes, banners)", "30%", "Light blue tint", "#C7D3DE"],
                      ["Accent (title highlight, date box)", "10%", "Orange", "#E8892B"],
                    ],
                    wide: true,
                  },
                },
                "**Why does it work?** The blue and orange sit opposite each other, so the accent stands out. The light tint adds breathing room, so the poster does not become a flat field of blue. Because orange is the accent at only 10%, it does not overpower the layout.",
              ],
              visual: { d: "tarpaulin" },
            },
          ],
        },
        { id: "drill", title: "Drill", name: "Harmony schemes", text: "Identify schemes, place them on the wheel, then balance a palette 60-30-10.", href: "#/play/harmony" },
      ],
    },
    {
      id: "l3",
      title: "In preparation",
      short: "In preparation",
      steps: [],
    },
  ],
};
