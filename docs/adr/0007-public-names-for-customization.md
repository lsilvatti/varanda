# Public names for customization

Varanda will accept custom CSS and JavaScript, and its owners should be able to change it as far as they want. Code like that needs something steady to hold on to, while the classes in the HTML come from Tailwind and change with every adjustment. Varanda therefore keeps a separate set of names, all starting with `varanda`, as a public interface: CSS variables, classes for each part of the page, and a few `data-` attributes.

## Considered Options

- **Letting people target the Tailwind classes**: no work now, but almost any change to a screen would break what they built.
- **More options in the Settings instead of custom code**: each option covers one wish, and never the unexpected ones. Themes cover the common wishes.

## Consequences

- Renaming or removing a public name is a breaking change, even when nothing in Varanda uses it.
- Varanda's own CSS stays inside cascade layers, so custom CSS wins without `!important`.
- Colors in components always come from the variables. A fixed color could not be customized.
