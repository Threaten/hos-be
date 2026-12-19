import type { Access } from "payload";
import { can, hideUnless } from "@/access/permissions";
import type { User } from "@/payload-types";

/**
 * Récolte de Saison (recolte.houseofsenses.vn): a House of Senses brand of jams, sauces and
 * syrups. It belongs to no branch, so its records have no branch field: super admins and the
 * people given the "Récolte de Saison" permission look after it.
 */
export const RECOLTE_GROUP = "Récolte de Saison";

export const recolteCan =
  (action: "read" | "update" | "delete"): Access =>
  ({ req }) =>
    can(req.user as User | null, "recolte", action);

/** The public site sees what is published; Récolte staff see everything */
export const publishedOrStaff: Access = ({ req }) =>
  can(req.user as User | null, "recolte", "read") || can(req.user as User | null, "recolte", "update")
    ? true
    : { published: { equals: true } };

export const hideRecolte = hideUnless("recolte");
