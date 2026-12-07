/**
 * @file Immutable tree helpers for ApiCollection nested folders and request items.
 *
 * 集合嵌套目录与请求节点的不可变树操作工具函数。
 */
import type {
  ApiCollection,
  ApiRequest,
  CollectionNode,
  HttpMethod,
} from "../types";

export function findRequestInNodes(
  nodes: CollectionNode[],
  itemId: string,
): ApiRequest | null {
  for (const node of nodes) {
    if (node.kind === "request" && node.id === itemId) {
      return node.request;
    }
    if (node.kind === "folder") {
      const found = findRequestInNodes(node.items, itemId);
      if (found) return found;
    }
  }
  return null;
}

export function findFirstRequestRef(
  collections: ApiCollection[],
): { collectionId: string; itemId: string; request: ApiRequest } | null {
  const walk = (
    nodes: CollectionNode[],
  ): { itemId: string; request: ApiRequest } | null => {
    for (const node of nodes) {
      if (node.kind === "request") {
        return { itemId: node.id, request: node.request };
      }
      const nested = walk(node.items);
      if (nested) return nested;
    }
    return null;
  };

  for (const col of collections) {
    const found = walk(col.items);
    if (found) {
      return { collectionId: col.id, ...found };
    }
  }
  return null;
}

export function updateRequestInNodes(
  nodes: CollectionNode[],
  itemId: string,
  updater: (req: ApiRequest) => ApiRequest,
): CollectionNode[] {
  return nodes.map((node) => {
    if (node.kind === "request") {
      if (node.id === itemId) {
        return { ...node, request: updater(node.request) };
      }
      return node;
    }
    return {
      ...node,
      items: updateRequestInNodes(node.items, itemId, updater),
    };
  });
}

export function removeNodeFromNodes(
  nodes: CollectionNode[],
  targetId: string,
): CollectionNode[] {
  const result: CollectionNode[] = [];
  for (const node of nodes) {
    if (node.id === targetId) continue;
    if (node.kind === "folder") {
      result.push({
        ...node,
        items: removeNodeFromNodes(node.items, targetId),
      });
    } else {
      result.push(node);
    }
  }
  return result;
}

export function insertNodeIntoFolder(
  nodes: CollectionNode[],
  folderId: string | null,
  newNode: CollectionNode,
): CollectionNode[] {
  if (!folderId) {
    return [...nodes, newNode];
  }
  return nodes.map((node) => {
    if (node.kind === "folder") {
      if (node.id === folderId) {
        return { ...node, items: [...node.items, newNode] };
      }
      return {
        ...node,
        items: insertNodeIntoFolder(node.items, folderId, newNode),
      };
    }
    return node;
  });
}

export function filterCollectionNodes(
  nodes: CollectionNode[],
  keyword: string,
  methodFilter: HttpMethod | "ALL",
): CollectionNode[] {
  const q = keyword.trim().toLowerCase();
  if (!q && methodFilter === "ALL") return nodes;

  const filtered: CollectionNode[] = [];
  for (const node of nodes) {
    if (node.kind === "request") {
      const matchesMethod =
        methodFilter === "ALL" || node.request.method === methodFilter;
      const matchesQuery =
        !q ||
        node.request.name.toLowerCase().includes(q) ||
        node.request.url.toLowerCase().includes(q) ||
        node.request.method.toLowerCase().includes(q);
      if (matchesMethod && matchesQuery) {
        filtered.push(node);
      }
    } else {
      const folderMatches = !q || node.name.toLowerCase().includes(q);
      const childMatches = filterCollectionNodes(
        node.items,
        folderMatches && methodFilter === "ALL" ? "" : keyword,
        methodFilter,
      );
      if (
        childMatches.length > 0 ||
        (folderMatches && methodFilter === "ALL" && node.items.length === 0)
      ) {
        filtered.push({ ...node, items: childMatches });
      }
    }
  }
  return filtered;
}

export function countRequestsInNodes(nodes: CollectionNode[]): number {
  let count = 0;
  for (const node of nodes) {
    if (node.kind === "request") count += 1;
    else count += countRequestsInNodes(node.items);
  }
  return count;
}
