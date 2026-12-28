import type { Identity } from "@varanda/contract";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { saveIdentity, uploadImage } from "../api.ts";
import { CobogoBlock } from "../brand.tsx";
import { ErrorMessage } from "../error-message.tsx";
import { Field } from "../field.tsx";
import { QueryStatus } from "../query-status.tsx";
import { useAppearance, useAppearanceChange } from "../theme/use-appearance.ts";
import { ImageField, type PickedImage } from "./image-field.tsx";

export function IdentitySection() {
  const { t } = useTranslation();
  const appearance = useAppearance();
  return (
    <section
      aria-labelledby="identity-title"
      className="varanda-panel flex flex-col gap-5 rounded-2xl bg-panel p-5"
    >
      <h3 id="identity-title" className="font-semibold text-xl">
        {t("identity.title")}
      </h3>
      {appearance.data ? (
        <IdentityForm identity={appearance.data.identity} />
      ) : (
        <QueryStatus query={appearance} />
      )}
    </section>
  );
}

const storedId = ({ id, file }: PickedImage) => (file ? uploadImage(file) : id);

function IdentityForm({ identity }: { identity: Identity }) {
  const { t } = useTranslation();
  const [logo, setLogo] = useState<PickedImage>({ id: identity.logoId });
  const [favicon, setFavicon] = useState<PickedImage>({ id: identity.faviconId });
  const save = useAppearanceChange(async (name: string) =>
    saveIdentity({ name, logoId: await storedId(logo), faviconId: await storedId(favicon) }),
  );

  return (
    <form
      className="flex max-w-xl flex-col gap-5"
      onChange={() => save.reset()}
      onSubmit={(event) => {
        event.preventDefault();
        const name = String(new FormData(event.currentTarget).get("installationName"));
        save.mutate(name, {
          onSuccess: ({ identity }) => {
            setLogo({ id: identity.logoId });
            setFavicon({ id: identity.faviconId });
          },
        });
      }}
    >
      <Field id="installation-name" label={t("identity.name")}>
        <input
          id="installation-name"
          name="installationName"
          defaultValue={identity.name}
          maxLength={40}
          required
        />
      </Field>
      <ImageField
        id="logo"
        label={t("identity.logo")}
        help={t("identity.logoHelp")}
        image={logo}
        fallback={<CobogoBlock className="size-12 flex-none" />}
        onChange={setLogo}
      />
      <ImageField
        id="favicon"
        label={t("identity.favicon")}
        help={t("identity.faviconHelp")}
        image={favicon}
        fallback={null}
        onChange={setFavicon}
      />
      <ErrorMessage error={save.error} />
      {save.isSuccess && <p role="status">{t("identity.saved")}</p>}
      <button type="submit" disabled={save.isPending} className="self-start">
        {t("identity.save")}
      </button>
    </form>
  );
}
