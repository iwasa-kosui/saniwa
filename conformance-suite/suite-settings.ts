import type { Client, OpAccount } from "./op-account.ts";

const alias = "saniwa-basic-op";

type Command = readonly (string | number)[];
type Task = { readonly task: string; readonly match: string; readonly optional?: boolean; readonly commands: readonly Command[] };
type Browser = readonly { readonly match: string; readonly tasks: readonly Task[] }[];
type ClientSettings = { readonly client_id: string; readonly client_secret: string };

export type SuiteSettings = {
  readonly alias: string;
  readonly description: string;
  readonly server: { readonly discoveryUrl: string; readonly login_hint: string };
  readonly client: ClientSettings;
  readonly client2: ClientSettings;
  readonly client_secret_post: ClientSettings;
  readonly browser: Browser;
  readonly override: Readonly<Record<string, { readonly browser: Browser }>>;
};

const clientSettings = ({ clientId, clientSecret }: Client): ClientSettings => ({ client_id: clientId, client_secret: clientSecret.reveal() });

const submit: Command = ["click", "css", "button.primary", "optional"];

const loginBrowser = ({ issuer, user }: OpAccount, beforeInput: readonly Command[]): Browser => {
  const authorize = `${issuer}/authorize*`;
  const interaction = `${issuer}/interaction/*`;
  return [
    {
      match: authorize,
      tasks: [
        {
          task: "Login",
          match: authorize,
          optional: true,
          commands: [
            ...beforeInput,
            ["text", "css", "input[name=username]:not([readonly])", user.username, "optional"],
            ["text", "css", "input[name=password]", user.password.reveal(), "optional"],
            submit,
          ],
        },
        { task: "Consent", match: interaction, optional: true, commands: [submit] },
        { task: "Continue", match: interaction, optional: true, commands: [submit] },
        { task: "Verify", match: `*/test/a/${alias}/callback*`, commands: [["wait", "id", "submission_complete", 10]] },
      ],
    },
  ];
};

const errorPageBrowser = ({ issuer }: OpAccount): Browser => {
  const authorize = `${issuer}/authorize*`;
  return [
    {
      match: authorize,
      tasks: [{ task: "Error page", match: authorize, commands: [["wait", "xpath", "//h1", 10, "エラー", "update-image-placeholder"]] }],
    },
  ];
};

export const suiteSettings = (account: OpAccount): SuiteSettings => {
  // パスワードの入力前に画面を保存するため、保存されるページにパスワードが入らない
  const loginPage = loginBrowser(account, [["wait", "xpath", "//h1", 10, "ログイン", "update-image-placeholder-optional"]]);
  const errorPage = errorPageBrowser(account);
  return {
    alias,
    description: "saniwa Basic OP",
    server: { discoveryUrl: `${account.issuer}/.well-known/openid-configuration`, login_hint: account.user.username },
    client: clientSettings(account.clients.basic),
    client2: clientSettings(account.clients.basic2),
    client_secret_post: clientSettings(account.clients.post),
    browser: loginBrowser(account, []),
    override: {
      "oidcc-prompt-login": { browser: loginPage },
      "oidcc-max-age-1": { browser: loginPage },
      "oidcc-ensure-registered-redirect-uri": { browser: errorPage },
      "oidcc-ensure-request-object-with-redirect-uri": { browser: errorPage },
    },
  };
};
