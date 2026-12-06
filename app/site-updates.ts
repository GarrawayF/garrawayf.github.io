import content from "../content/site-updates.json";
import { siteUpdatesSchema, visitorListings } from "./site-updates-schema";

export const fullSiteUpdates = siteUpdatesSchema.parse(content);
export const siteUpdates = visitorListings(fullSiteUpdates);
export const listingBuildTime = Date.now();
