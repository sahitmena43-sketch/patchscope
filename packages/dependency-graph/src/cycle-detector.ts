import type { DependencyCycle, DependencyGraph } from "./types.js";

export function detectDependencyCycles(graph: DependencyGraph): DependencyCycle[] {
  const adjacency = new Map<string, string[]>();
  for (const node of graph.nodes) adjacency.set(node.id, []);
  for (const edge of graph.edges) adjacency.get(edge.from)?.push(edge.to);

  let nextIndex = 0;
  const indices = new Map<string, number>();
  const lowLinks = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const cycles: DependencyCycle[] = [];

  const connect = (node: string): void => {
    indices.set(node, nextIndex);
    lowLinks.set(node, nextIndex++);
    stack.push(node);
    onStack.add(node);

    for (const neighbor of adjacency.get(node) ?? []) {
      if (!indices.has(neighbor)) {
        connect(neighbor);
        lowLinks.set(node, Math.min(lowLinks.get(node)!, lowLinks.get(neighbor)!));
      } else if (onStack.has(neighbor)) {
        lowLinks.set(node, Math.min(lowLinks.get(node)!, indices.get(neighbor)!));
      }
    }

    if (lowLinks.get(node) === indices.get(node)) {
      const component: string[] = [];
      let member: string;
      do {
        member = stack.pop()!;
        onStack.delete(member);
        component.push(member);
      } while (member !== node);

      const selfLoop = (adjacency.get(node) ?? []).includes(node);
      if (component.length > 1 || selfLoop) cycles.push({ files: component.sort() });
    }
  };

  for (const node of adjacency.keys()) if (!indices.has(node)) connect(node);
  return cycles.sort((a, b) => a.files[0]!.localeCompare(b.files[0]!));
}