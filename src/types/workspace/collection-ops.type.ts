import type { CurlImport } from "../transfer/curl.type.ts";
import type {
  ApiRequest,
  KeyValue,
  RequestAuth,
  RequestExample,
  RequestProtocol,
} from "./request.type.ts";
import type { Collection } from "./collection.type.ts";
import type { EnvironmentVariable } from "./environment.type.ts";
import type { OpenedWorkspace } from "./workspace-store.type.ts";

export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

export type SavedRequest = DistributiveOmit<ApiRequest, "type" | "examples">;

export type SavedRequestOf<P extends RequestProtocol> = Extract<
  SavedRequest,
  { protocol: P }
>;

export type ExampleInput = Omit<RequestExample, "id" | "seq">;

export interface CollectionSettings {
  name: string;
  description: string;
  auth: RequestAuth;
  variables: KeyValue[];
}

export interface FolderSettings {
  name: string;
  description: string;
  auth: RequestAuth;
}

export interface EnvironmentSettings {
  name: string;
  variables: EnvironmentVariable[];
}

export type CollectionOp =
  | { op: "update-workspace"; description: string }
  | { op: "create-environment"; name: string }
  | { op: "update-environment"; id: string; settings: EnvironmentSettings }
  | { op: "duplicate-environment"; id: string }
  | { op: "delete-environment"; id: string }
  | { op: "update-globals"; variables: EnvironmentVariable[] }
  | { op: "set-default-environment"; id: string | null }
  | { op: "create-collection"; name: string; description: string }
  | { op: "update-collection"; id: string; settings: CollectionSettings }
  | { op: "delete-collection"; id: string }
  | {
      op: "create-folder";
      parentId: string;
      name: string;
      description: string;
    }
  | { op: "update-folder"; id: string; settings: FolderSettings }
  | { op: "delete-folder"; id: string }
  | {
      op: "create-request";
      parentId: string;
      name: string;
      protocol: RequestProtocol;
      curl?: CurlImport;
    }
  | { op: "save-request"; request: SavedRequest }
  | { op: "duplicate-request"; id: string }
  | { op: "delete-request"; id: string }
  | { op: "create-example"; requestId: string; example: ExampleInput }
  | { op: "update-example"; id: string; example: ExampleInput }
  | { op: "delete-example"; id: string }
  | { op: "import-collection"; collection: Collection }
  | { op: "import-environment"; environment: EnvironmentSettings };

export type CollectionOpName = CollectionOp["op"];

export interface ApplyCollectionOpParams {
  workspaceId: string;
  op: CollectionOp;
}

export interface CollectionOpResult {
  workspace: OpenedWorkspace;
  createdId: string | null;
}

export type MoveCollectionTarget =
  { kind: "existing"; workspaceId: string } | { kind: "new"; name: string };

export interface MoveCollectionParams {
  workspaceId: string;
  collectionId: string;
  target: MoveCollectionTarget;
}

export interface MoveCollectionResult {
  workspace: OpenedWorkspace;
  target: { id: string; name: string };
  collectionId: string | null;
}
