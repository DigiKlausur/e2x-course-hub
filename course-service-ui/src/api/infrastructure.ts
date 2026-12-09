import { requests } from "./client";
import { urlJoin } from "./http";
import { config } from "@config";
import type {
  ImageCatalogResponse,
  ResourceCatalogResponse,
  WorkspacePresetsResponse,
} from "./types";

const base_url = config.apiUrl;
const infrastructure_url = urlJoin(base_url, "catalogs");

export const infrastructureAPI = {
  fetchImageCatalog: async (): Promise<ImageCatalogResponse> => {
    return requests.get<ImageCatalogResponse>(
      urlJoin(infrastructure_url, "image-catalog"),
    );
  },
  fetchResourceCatalog: async (): Promise<ResourceCatalogResponse> => {
    return requests.get<ResourceCatalogResponse>(
      urlJoin(infrastructure_url, "resource-categories"),
    );
  },
  fetchWorkspacePresets: async (): Promise<WorkspacePresetsResponse> => {
    return requests.get<WorkspacePresetsResponse>(
      urlJoin(infrastructure_url, "workspace-presets"),
    );
  },
};
