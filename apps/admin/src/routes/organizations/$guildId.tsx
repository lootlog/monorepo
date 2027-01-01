import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ScrollText } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { GuildAuditTable } from "@/components/guild-audit-table";
import { GuildDiscord } from "@/components/guild-discord";
import { GuildMembers } from "@/components/guild-members";
import { GuildNotifications } from "@/components/guild-notifications";
import { GuildPlanForm } from "@/components/guild-plan-form";
import { GuildRoles } from "@/components/guild-roles";
import { GuildSummary } from "@/components/guild-summary";
import { GuildSuspension } from "@/components/guild-suspension";
import { GuildVanityUrl } from "@/components/guild-vanity-url";
import { Section } from "@/components/section";
import { text } from "@/lib/messages";
import { readPage, readText } from "@/lib/search-params";
import { getGuild } from "@/server/guilds";
import { getWebUrl } from "@/server/queries";

type GuildPageSearch = {
  members?: string | undefined;
  page?: number | undefined;
};

export const Route = createFileRoute("/organizations/$guildId")({
  validateSearch: (search: {
    members?: unknown;
    page?: unknown;
  }): GuildPageSearch => ({
    members: readText(search.members),
    page: readPage(search.page),
  }),
  loaderDeps: ({ search }) => ({ members: search.members, page: search.page }),
  loader: async ({ params, deps }) => {
    const [guild, webUrl] = await Promise.all([
      getGuild({
        data: {
          guildId: params.guildId,
          memberSearch: deps.members,
          memberPage: deps.page ?? 1,
        },
      }),
      getWebUrl(),
    ]);

    return { ...guild, webUrl };
  },
  remountDeps: ({ params }) => params.guildId,
  component: GuildPage,
});

function GuildPage() {
  const { details, members, webUrl } = Route.useLoaderData();
  const { members: memberSearch, page } = Route.useSearch();
  const { organization: guild } = details;

  return (
    <>
      <BackLink render={<Link to="/organizations" />}>
        {text.backToGuilds}
      </BackLink>
      <GuildSummary details={details} webUrl={webUrl} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          id="suspension"
          title={text.suspensionHeading}
          description={text.suspensionDescription}
        >
          <GuildSuspension
            key={details.suspension?.at ?? "active"}
            details={details}
          />
        </Section>
        <Section
          id="plan"
          title={text.planHeading}
          description={text.planGuildDescription}
        >
          <GuildPlanForm
            key={details.entitlement.changed?.at ?? "default"}
            guildId={guild.id}
            entitlement={details.entitlement}
          />
        </Section>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          id="discord"
          title={text.discordHeading}
          description={text.discordDescription}
        >
          <GuildDiscord guildId={guild.id} discord={details.discord} />
        </Section>
        <div className="flex flex-col gap-6">
          <Section
            id="vanity"
            title={text.vanityHeading}
            description={text.vanityDescription}
          >
            <GuildVanityUrl guildId={guild.id} vanityUrl={guild.vanityUrl} />
          </Section>
          <Section id="notifications" title={text.notificationsHeading}>
            <GuildNotifications notifications={details.notifications} />
          </Section>
        </div>
      </div>
      <Section
        id="roles"
        title={text.rolesListHeading}
        description={text.rolesListDescription}
        flush
      >
        <GuildRoles roles={details.roles} />
      </Section>
      <Section id="members" title={text.membersHeading} flush>
        <GuildMembers
          guildId={guild.id}
          members={members}
          search={memberSearch}
          page={page ?? 1}
        />
      </Section>
      <Section id="history" title={text.guildAuditHeading} flush>
        <GuildAuditTable
          entries={details.audit}
          showGuild={false}
          empty={
            <EmptyState compact icon={ScrollText} title={text.auditEmpty} />
          }
        />
      </Section>
    </>
  );
}
