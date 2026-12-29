import type { AccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";

export const indexPolicyOrganizations = ({
  organizations,
}: AccessPolicySnapshot) =>
  new Map(
    organizations.map((organization) => [
      organization.organizationId,
      organization,
    ]),
  );
