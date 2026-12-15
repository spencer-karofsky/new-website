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
    id: "resume",
    title: "Resume",
    label: "Resume",
    summary: "",
    body: ["Northeastern M.S. in AI and Robotics, 2027", "Northeastern B.S. in Computer Science and AI, 2026"],
    tags: [],
    sketches: [],
    related: [],
  },
  {
    id: "rover",
    title: "Autonomous mobile manipulator",
    label: "Rover",
    summary: "A rover with a 6-DoF arm.",
    body: [
      "Jetson Orin Nano running ROS 2. Lidar SLAM, stereo camera with IMU, YOLOv8 object detection, inverse kinematics. Touchscreen controller on a Raspberry Pi 5. 3D-printed chassis with 50+ custom parts in Onshape.",
    ],
    tags: ["ROS 2", "Jetson Orin Nano", "Lidar SLAM", "Stereo vision", "Onshape"],
    scene: "robotics",
    sketches: ["rover", "arm"],
    related: ["map", "cube"],
  },
  {
    id: "cube",
    title: "Machine learning",
    label: "Machine learning",
    summary: "Models implemented from the original papers.",
    body: [
      "Transformers, BERT, Word2Vec, DDPM, DDIM, U-Net, CLIP.",
      "Current: terrain classification from proprioceptive data, separating terrain signal from driving-style shortcuts.",
    ],
    tags: ["PyTorch", "Transformers", "Diffusion"],
    scene: "ml",
    sketches: ["matrix"],
    related: ["dalle", "rover"],
  },
  {
    id: "dalle",
    title: "DALL-E 2 replication",
    label: "DALL-E 2",
    summary: "DALL-E 2 implemented from scratch.",
    body: [
      "Attention-based prior, diffusion decoder, diffusion U-Net upsampler. Trained on AWS (EC2, S3, SageMaker). EMA, classifier-free guidance, FP16, 10x throughput improvement.",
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
    title: "Software",
    label: "Software",
    summary: "RAG system, LLM assistant, 3D reconstruction pipeline.",
    body: [
      "RAG system and internal LLM assistant for a Boston non-profit. 3D reconstruction pipeline for thermal cameras. This site: Next.js and Three.js on S3 and CloudFront.",
    ],
    tags: ["Python", "TypeScript", "AWS", "React"],
    scene: "swe",
    sketches: ["manual"],
    related: ["map", "dalle"],
  },
  {
    id: "map",
    title: "3D-printed Boston map",
    label: "Boston map",
    summary: "A 3 by 2 foot map of Boston.",
    body: ["12 printed tiles in six colors."],
    tags: ["OpenStreetMap", "Blender", "3D printing"],
    sketches: ["map"],
    related: ["rover", "winder"],
  },
  {
    id: "winder",
    title: "Watch winder",
    label: "Watch winder",
    summary: "A watch winder I designed and built for my grandfather.",
    body: [
      "A 3D-printed body wrapped in leather, with a glass door and an ESP32 that runs the winder on a timer.",
    ],
    tags: ["ESP32", "3D printing", "Leatherwork", "Product design"],
    sketches: ["gear"],
    related: ["map"],
  },
];

export const BIO = {
  title: "Where it started",
  paragraphs: [
    "My engineering career started long before I could code, or had even heard of machine learning. It started on my childhood bedroom floor, long after bedtime, by the glow of a nightlight dim enough that my parents would think I was asleep. That's where I sketched inventions and wrote user manuals for machines that didn't exist yet, certain that I'd one day build them.",
    "Building them was the hard part. I never had the right materials, just my art supplies and whatever scraps I could sneak out of my dad's woodworking shop. When an invention needed a rigid 3D part, I made it from construction paper, string, and a lot of duct tape. If a part didn't exist, I made one. If I didn't know how something worked, I took it apart until I did.",
    "What started as my biggest obstacle became the way I solve problems. The construction paper became a 3D printer, and the duct tape became code, but the instinct never changed: when the right tool, dataset, or part doesn't exist, I build it. That's why I replicated DALL-E 2 from scratch instead of calling an API. Those late nights taught me that constraints aren't a reason to stop. They're usually where the most interesting solutions come from.",
    "Today I'm finishing my master's in AI with a concentration in robotics at Northeastern, still building the machines I used to sketch on this floor.",
  ],
};

// Hidden around the room. Drafts: replace with your own.
// Hidden around the room.
export const FACTS: { id: string; where: string; text: string }[] = [
  { id: "f-rovers", where: "under the bed", text: "This is my fourth self-driving rover. The first ran on an Arduino in 2020." },
  { id: "f-tape", where: "behind the duct tape", text: "Before I had a 3D printer, I made parts from construction paper, string and duct tape." },
  { id: "f-screws", where: "on the dresser", text: "I'm designing a robot that drives small screws." },
  { id: "f-panda", where: "with the panda", text: "I love giant pandas." },
  { id: "f-leather", where: "in the closet", text: "I 3D printed a deboss die for leatherwork." },
];

export const NAME = "Spencer Karofsky";
export const CONTACT = [
  { label: "Email", href: "mailto:spencerkarofsky@gmail.com" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/spencer-karofsky" },
];
export const TAGLINE = "Robotics, machine learning and software";

// The guided tour, in order. Captions for projects come from PROJECTS.
export const TOUR: { kind: "project" | "story" | "fact"; id: string }[] = [
  { kind: "project", id: "rover" },
  { kind: "project", id: "cube" },
  { kind: "project", id: "dalle" },
  { kind: "project", id: "monitor" },
  { kind: "project", id: "map" },
  { kind: "project", id: "winder" },
  { kind: "fact", id: "f-panda" },
];
export const TOUR_STORY = "Where it started: sketching inventions on this floor after bedtime, by the light of that nightlight.";
