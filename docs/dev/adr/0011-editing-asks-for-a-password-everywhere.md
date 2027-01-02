# Editing asks for a password everywhere

With [ADR 0010](0010-no-read-only-access.md), whoever had logged in, or came from an Open Network, could change everything at once. A browser stays logged in for weeks, and on an Open Network any device counts, so the maintainer wants a barrier right where it matters: editing and the Settings ask for the Editing Password each time the page is opened, whatever let the person in. It is the password of the login until the Administrator chooses another.

The menu is no longer in the Header. A gear in the corner of the window asks for the password and then holds the menu, where "Log out" locks editing again.

## Considered Options

- **Hiding the menu in the browser alone**: rejected, because any device on an Open Network could still send the requests. The server refuses whatever is not about seeing the Page.
- **A cookie, as for the login**: rejected, because it would outlive the page and other tabs would share it. The token goes in a header of its own, which also stops another site from using it where there is no login cookie.
- **Keeping the token only in memory**: rejected, because custom JavaScript makes the browser load the page again on the way to the Settings. `sessionStorage` lasts through that and ends with the tab.
- **Bringing back what a Visitor saw while editing is locked**: not done. The lock is about changing things. Whoever may open the Page reads all of it, private addresses included, so the migration of ADR 0010 that empties the Open Networks stays.

## Consequences

- A new route is locked unless it is listed in `editing-routes.ts` as needed to see the Page.
- Restarting Varanda locks editing. A browser that finds out asks for the password over the screen, and nothing typed is lost.
- Ending the login itself moved to the Settings, because "Log out" in the menu leaves the Page in sight.
- Custom JavaScript runs on the Page and can use an unlocked browser, as it could before.
