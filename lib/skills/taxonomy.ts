// Chuẩn hoá token kỹ năng để so khớp: lowercase, gộp khoảng trắng, bỏ dấu câu ở hai rìa
// (giữ dấu ở giữa như "node.js", "c++", "ci/cd").
export function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^[\s.,;:!?•|/-]+|[\s.,;:!?•|/-]+$/g, "")
    .trim();
}

// alias (đã normalize) -> canonical display label. Seed tập IT phổ biến; mở rộng bằng cách thêm mục.
export const SKILL_ALIASES: Record<string, string> = {
  react: "React", reactjs: "React", "react.js": "React", "react js": "React",
  "react native": "React Native", "react-native": "React Native",
  node: "Node.js", nodejs: "Node.js", "node.js": "Node.js", "node js": "Node.js",
  js: "JavaScript", javascript: "JavaScript",
  ts: "TypeScript", typescript: "TypeScript",
  nextjs: "Next.js", "next.js": "Next.js", "next js": "Next.js",
  nuxt: "Nuxt.js", nuxtjs: "Nuxt.js",
  vue: "Vue.js", vuejs: "Vue.js", "vue.js": "Vue.js",
  angular: "Angular", angularjs: "Angular",
  express: "Express.js", expressjs: "Express.js",
  nestjs: "NestJS",
  html: "HTML", html5: "HTML", css: "CSS", css3: "CSS",
  tailwind: "Tailwind CSS", tailwindcss: "Tailwind CSS", "tailwind css": "Tailwind CSS",
  py: "Python", python: "Python",
  golang: "Go", go: "Go",
  "c#": "C#", csharp: "C#", "c sharp": "C#", dotnet: ".NET", net: ".NET",
  "c++": "C++", cpp: "C++",
  java: "Java", kotlin: "Kotlin",
  php: "PHP", laravel: "Laravel",
  ruby: "Ruby", rails: "Ruby on Rails", "ruby on rails": "Ruby on Rails",
  sql: "SQL", mysql: "MySQL", postgres: "PostgreSQL", postgresql: "PostgreSQL", psql: "PostgreSQL",
  mongo: "MongoDB", mongodb: "MongoDB", redis: "Redis",
  docker: "Docker", k8s: "Kubernetes", kubernetes: "Kubernetes",
  aws: "AWS", gcp: "Google Cloud", azure: "Azure",
  git: "Git", "ci/cd": "CI/CD", cicd: "CI/CD",
  rest: "REST API", "rest api": "REST API", restful: "REST API",
  graphql: "GraphQL", grpc: "gRPC",
  linux: "Linux",
};

// Trả khoá so khớp + nhãn hiển thị. Alias -> canonical; token lạ -> fallback (key normalize, label giữ input).
export function canonicalizeSkill(raw: string): { key: string; label: string } {
  const norm = normalizeToken(raw);
  const canonical = SKILL_ALIASES[norm];
  if (canonical) return { key: normalizeToken(canonical), label: canonical };
  return { key: norm, label: raw.trim().replace(/\s+/g, " ") };
}
