export type LocalizedText = {
  en: string;
  zh?: string;
};
export type ResourceType =
  | "website"
  | "documentation"
  | "article"
  | "repository"
  | "online-tool"
  | "file"
  | "font"
  | "other";
export type ResourceStatus = "active" | "read-later" | "archived";
export interface Space {
  id: string;
  name: LocalizedText;
  order: number;
}
export interface Category {
  id: string;
  spaceId: string;
  parentId: string | null;
  name: LocalizedText;
  order: number;
  modifiedAt?: string;
  createdAt?: string;
}
export interface Resource {
  id: string;
  title: string;
  url?: string;
  fileRef?: string;
  description: string;
  type: ResourceType;
  status: ResourceStatus;
  createdAt: string;
  updatedAt: string;
  lastVisitedAt?: string;
  visitCount: number;
  font?: {
    family: string;
    style: string;
    weight: number;
    format: string;
    license: string;
  };
}
export interface Tag {
  id: string;
  name: string;
  normalizedName: string;
  createdAt: string;
}
export interface Collection {
  id: string;
  name: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}
export interface FavoriteReference {
  entityType: "tool" | "resource";
  entityId: string;
  createdAt: string;
}
export interface Source {
  id: string;
  resourceId: string;
  sourceType: "builtin" | "imported" | "custom";
  sourceFile?: string;
  originalTitle?: string;
  originalUrl?: string;
  originalPath?: string[];
  originalAddedAt?: string;
  originalIcon?: string;
}
export interface Library {
  version: 1;
  seedVersion: number;
  spaces: Space[];
  categories: Category[];
  resources: Resource[];
  tags: Tag[];
  collections: Collection[];
  categoryRelations: {
    resourceId: string;
    categoryId: string;
    order: number;
  }[];
  tagRelations: {
    resourceId: string;
    tagId: string;
  }[];
  collectionRelations: {
    resourceId: string;
    collectionId: string;
    order: number;
  }[];
  favorites: FavoriteReference[];
  sources: Source[];
}
export interface ParsedBookmarks {
  folders: {
    path: string[];
    modifiedAt?: string;
    addedAt?: string;
  }[];
  bookmarks: {
    title: string;
    url: string;
    path: string[];
    addedAt?: string;
    icon?: string;
  }[];
  invalid: number;
  total: number;
}
