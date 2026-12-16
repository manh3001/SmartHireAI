import { canonicalizeSkill } from "./taxonomy";

export type LearningResource = { label: string; url: string };

// Key = canonicalizeSkill(canonical label).key (khớp taxonomy). Link là URL ổn định (docs chính thức + roadmap).
export const LEARNING_RESOURCES: Record<string, LearningResource[]> = {
  react: [
    { label: "React docs", url: "https://react.dev/learn" },
    { label: "Roadmap", url: "https://roadmap.sh/react" },
  ],
  javascript: [
    { label: "MDN JavaScript", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript" },
    { label: "javascript.info", url: "https://javascript.info/" },
  ],
  typescript: [
    { label: "TypeScript Handbook", url: "https://www.typescriptlang.org/docs/handbook/intro.html" },
  ],
  "node.js": [
    { label: "Node.js docs", url: "https://nodejs.org/en/learn" },
    { label: "Roadmap", url: "https://roadmap.sh/nodejs" },
  ],
  "next.js": [
    { label: "Next.js Learn", url: "https://nextjs.org/learn" },
  ],
  "vue.js": [
    { label: "Vue docs", url: "https://vuejs.org/guide/introduction.html" },
  ],
  python: [
    { label: "Python docs", url: "https://docs.python.org/3/tutorial/" },
    { label: "Roadmap", url: "https://roadmap.sh/python" },
  ],
  go: [
    { label: "A Tour of Go", url: "https://go.dev/tour/" },
  ],
  java: [
    { label: "Java Tutorials", url: "https://dev.java/learn/" },
    { label: "Roadmap", url: "https://roadmap.sh/java" },
  ],
  "c#": [
    { label: "C# docs", url: "https://learn.microsoft.com/en-us/dotnet/csharp/" },
  ],
  php: [
    { label: "PHP Manual", url: "https://www.php.net/manual/en/" },
  ],
  sql: [
    { label: "SQLBolt", url: "https://sqlbolt.com/" },
  ],
  postgresql: [
    { label: "PostgreSQL Tutorial", url: "https://www.postgresqltutorial.com/" },
  ],
  mongodb: [
    { label: "MongoDB University", url: "https://learn.mongodb.com/" },
  ],
  docker: [
    { label: "Docker docs", url: "https://docs.docker.com/get-started/" },
    { label: "Roadmap", url: "https://roadmap.sh/docker" },
  ],
  kubernetes: [
    { label: "Kubernetes Basics", url: "https://kubernetes.io/docs/tutorials/kubernetes-basics/" },
  ],
  aws: [
    { label: "AWS Skill Builder", url: "https://skillbuilder.aws/" },
  ],
  git: [
    { label: "Pro Git", url: "https://git-scm.com/book/en/v2" },
  ],
  graphql: [
    { label: "GraphQL docs", url: "https://graphql.org/learn/" },
  ],
  "rest api": [
    { label: "REST API Tutorial", url: "https://restfulapi.net/" },
  ],
  "tailwind css": [
    { label: "Tailwind docs", url: "https://tailwindcss.com/docs/installation" },
  ],
};

// Trả tài nguyên học cho một kỹ năng: curated nếu có; ngược lại fallback link tìm kiếm tất định.
// Luôn trả mảng không rỗng.
export function learningResourcesFor(skillLabel: string): LearningResource[] {
  const { key, label } = canonicalizeSkill(skillLabel);
  const curated = LEARNING_RESOURCES[key];
  if (curated && curated.length > 0) return curated;
  return [
    {
      label: "Tìm khoá học",
      url: `https://www.google.com/search?q=${encodeURIComponent("học " + label)}`,
    },
    {
      label: "Video hướng dẫn",
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(label + " tutorial")}`,
    },
  ];
}
