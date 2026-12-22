import { relations } from 'drizzle-orm';

import { profiles, profileSocialLinks } from './schema';

// Keep cross-environment joins out of the shared relational client. Editorial
// queries receive a scoped table set from the corresponding transaction.
export const profileRelations = relations(profiles, ({ many }) => ({
  socialLinks: many(profileSocialLinks),
}));

export const profileSocialLinkRelations = relations(
  profileSocialLinks,
  ({ one }) => ({
    profile: one(profiles, {
      fields: [profileSocialLinks.profileId],
      references: [profiles.id],
    }),
  })
);
