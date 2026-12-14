// Content for the bedroom. Everything a visitor can read lives here, so copy edits
// never touch the scene code.

export type SceneKey = "robotics" | "ml" | "swe";

export type Project = {
  id: string;
  title: string;
  label: string; // short label shown on hover in the room
  summary: string;
  body: string[];
  tags: string[];
  links?: { label: string; href: string }[];
  scene?: SceneKey; // one of the existing visualizations, shown in the panel
  sketches: string[]; // floor sketches that fed into it
  related: string[]; // other projects it branched into or out of
};

export const PROJECTS: Project[] = [
  {
    id: "rover",
    title: "Autonomous mobile manipulator",
    label: "rover",
    summary: "A small rover that maps a room with lidar and picks things up with its own arm.",
    body: [
      "The fourth self-driving rover I have built: an Arduino version in a 2020 high school class, a Raspberry Pi 3 version in 2022, a demo day version in early 2026, and now this one on a Jetson Orin Nano running ROS 2.",
      "It runs lidar SLAM, stereo vision with IMU fusion, YOLOv8 object detection, and a touchscreen handheld where you tap an object to send the rover to it. The chassis is more than 50 custom parts designed in Onshape and printed in Tough PLA.",
    ],
    tags: ["ROS 2", "Jetson Orin Nano", "Lidar SLAM", "Stereo vision", "Onshape"],
    scene: "robotics",
    sketches: ["rover", "arm"],
    related: ["map", "cube"],
  },
  {
    id: "cube",
    title: "Machine learning from first principles",
    label: "the cube",
    summary: "Reading the papers and rebuilding the models until I can derive them by hand.",
    body: [
      "Transformers, BERT, Word2Vec, DDPM, DDIM, U-Net and CLIP, each implemented from the paper rather than a library. The cube is the matrix multiplication at the center of all of them: rows meet columns, products sum, tiles run in parallel.",
      "Currently: a grad project separating real terrain signal from driving-style shortcuts in proprioceptive terrain classification.",
    ],
    tags: ["PyTorch", "Transformers", "Diffusion", "Research"],
    scene: "ml",
    sketches: ["matrix"],
    related: ["dalle", "rover"],
  },
  {
    id: "dalle",
    title: "DALL-E 2, from scratch",
    label: "dall-e 2",
    summary: "A full text-to-image system, rebuilt in four months with no prior generative AI experience.",
    body: [
      "An attention-based prior, a diffusion decoder and a diffusion U-Net upsampler, trained on infrastructure I set up myself on AWS.",
      "EMA, classifier-free guidance and FP16 training, with a 10x throughput improvement along the way. The prints over the bed go from pure noise to an image, one denoising step at a time.",
    ],
    tags: ["Diffusion", "CLIP", "AWS", "SageMaker"],
    links: [
      { label: "Full write-up", href: "/dall-e-2/" },
      { label: "GitHub", href: "https://github.com/spencer-karofsky/aws_diffusion_model" },
    ],
    sketches: ["matrix", "manual"],
    related: ["cube"],
  },
  {
    id: "monitor",
    title: "Software that ships",
    label: "the code",
    summary: "The systems behind the models: pipelines, infrastructure, APIs and the apps people touch.",
    body: [
      "A RAG system and an internal LLM assistant for a Boston non-profit, a 3D reconstruction pipeline for thermal cameras, and this site, deployed through GitHub Actions to S3 and CloudFront.",
    ],
    tags: ["Python", "TypeScript", "AWS", "React"],
    scene: "swe",
    sketches: ["manual"],
    related: ["map", "dalle"],
  },
  {
    id: "map",
    title: "Boston, printed",
    label: "boston map",
    summary: "A three by two foot coffee table of Boston with live MBTA trains running through it.",
    body: [
      "Twelve printed tiles from Back Bay and the Charles across Beacon Hill to the harbor, stacked in six colors from water up to buildings. An ESP32 pulls the MBTA API and moves each train as its own LED.",
    ],
    tags: ["OpenStreetMap", "Blender", "ESP32", "MBTA API"],
    sketches: ["map"],
    related: ["rover", "winder"],
  },
  {
    id: "winder",
    title: "A watch winder for my grandfather",
    label: "watch winder",
    summary: "A watch winder for my grandfather, styled after his Aston Martin.",
    body: [
      "He's old school, so it had to work without him ever thinking about it. An ESP32 runs the winder on a timer and stops it on its own, and the only controls are two toggle switches: one for direction, one for the lights.",
      "Inside, a small N20 motor turns the watch through a 3D-printed 5:1 gear. Outside, it's racing green leather with a tan interior and a glass door that drops down on friction hinges, like the car he loves. I'm building two, one for him and one for me.",
    ],
    tags: ["ESP32", "3D printing", "Leatherwork", "Product design"],
    sketches: ["gear"],
    related: ["map"],
  },
];

export const BIO = {
  title: "The nightlight",
  paragraphs: [
    "My engineering career started long before I could code, or had even heard of machine learning. It started on my childhood bedroom floor, long after bedtime, by the glow of a nightlight dim enough that my parents would think I was asleep. That's where I sketched inventions and wrote user manuals for machines that didn't exist yet, certain that I'd one day build them.",
    "Building them was the hard part. I never had the right materials, just my art supplies and whatever scraps I could sneak out of my dad's woodworking shop. When an invention needed a rigid 3D part, I made it from construction paper, string, and a lot of duct tape. If a part didn't exist, I made one. If I didn't know how something worked, I took it apart until I did.",
    "What started as my biggest obstacle became the way I solve problems. The construction paper became a 3D printer, and the duct tape became code, but the instinct never changed: when the right tool, dataset, or part doesn't exist, I build it. That's why I replicated DALL-E 2 from scratch instead of calling an API. Those late nights taught me that constraints aren't a reason to stop. They're usually where the most interesting solutions come from.",
  ],
};

// Hidden around the room. Drafts: replace with your own.
export const FACTS: { id: string; where: string; text: string }[] = [
  { id: "f-rovers", where: "under the bed", text: "This is my fourth self-driving rover. The first one ran on an Arduino in a high school engineering class." },
  { id: "f-tape", where: "behind the duct tape", text: "Before I had a 3D printer, every rigid part I made was construction paper, string and duct tape." },
  { id: "f-screws", where: "on the dresser", text: "I am designing a robot whose only job is driving tiny screws, because I hate doing it by hand." },
  { id: "f-panda", where: "with the panda", text: "I love giant pandas. That explains the one on the beanbag." },
  { id: "f-leather", where: "in the closet", text: "When I could not buy a deboss die for leather, I printed one." },
];

export const NAME = "Spencer Karofsky";
export const CONTACT = [
  { label: "Email", href: "mailto:spencerkarofsky@gmail.com" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/spencer-karofsky" },
];
export const TAGLINE = "Robotics, machine learning and software, built from scratch";

// The guided tour, in order. Captions for projects come from PROJECTS.
export const TOUR: { kind: "project" | "story" | "fact"; id: string }[] = [
  { kind: "story", id: "story" },
  { kind: "project", id: "rover" },
  { kind: "project", id: "cube" },
  { kind: "project", id: "dalle" },
  { kind: "project", id: "monitor" },
  { kind: "project", id: "map" },
  { kind: "project", id: "winder" },
  { kind: "fact", id: "f-panda" },
];
export const TOUR_STORY = "Where it started: sketching inventions on this floor after bedtime, by the light of that nightlight.";
