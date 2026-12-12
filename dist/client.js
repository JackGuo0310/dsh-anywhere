"use strict";
(() => {
  // src/locale.generated.ts
  var localeNamespace = "dsh-remote-access";
  var dictionaries = {
    "en": {
      "title": "Remote Access Gateway",
      "summary": "Manage LAN, Tailscale, and public-tunnel access. Every external request passes through the login gateway.",
      "safetyBody": "Do not expose DSH's original port directly. Publish only this gateway and require HTTPS for public access.",
      "overviewTitle": "Status",
      "gatewayRunning": "Access gateway",
      "administratorReady": "Administrator password",
      "listenAddress": "Listen address",
      "tunnelState": "Public tunnel",
      "yes": "Enabled",
      "no": "Disabled",
      "configured": "Configured",
      "notConfigured": "Not configured",
      "working": "Working\u2026",
      "refreshStatus": "Refresh status",
      "discoverNetwork": "Detect LAN",
      "detectTailscale": "Detect Tailscale",
      "lanFound": "Available on the LAN at:",
      "lanNotFound": "No usable LAN IPv4 address was detected.",
      "tailscaleFound": "Tailscale detected:",
      "tailscaleNotFound": "No usable Tailscale address was detected.",
      "tailscaleNotInstalled": "Tailscale is not installed, or its command is not on PATH.",
      "tailscaleDisconnected": "Tailscale is installed but not connected.",
      "tunnelTitle": "Connections and sessions",
      "tunnelBody": "Configure a provider before starting or restarting the tunnel. Revoking sessions signs out every remote device.",
      "tunnelNeedsConfiguration": "No tunnel provider is configured. Complete the tunnel settings in the configuration file first.",
      "startTunnel": "Start tunnel",
      "restartTunnel": "Restart tunnel",
      "revokeSessions": "Revoke all sessions",
      "tunnelStarted": "Tunnel started.",
      "tunnelRestarted": "Tunnel restarted.",
      "sessionsRevoked": "All remote sessions were revoked.",
      "initializePasswordTitle": "Set initial administrator password",
      "initializePasswordBody": "No current password is required the first time. Set a password of at least 10 characters to enable remote access.",
      "initializePassword": "Set password",
      "passwordInitialized": "Administrator password configured.",
      "changePasswordTitle": "Change administrator password",
      "changePasswordBody": "Verify the current password, save its replacement, and revoke all remote sessions.",
      "currentPassword": "Current password",
      "newPassword": "New password (minimum 10 characters)",
      "confirmPassword": "Confirm new password",
      "changePassword": "Change password",
      "passwordTooShort": "The new password must be at least 10 characters.",
      "passwordMismatch": "New passwords do not match.",
      "passwordChanged": "Password changed. All remote sessions were revoked.",
      "configurationTitle": "Access configuration",
      "configurationBody": "The four access modes switch on and off independently and share one port number. Local, LAN, and Tailscale are local listeners bound to their own interfaces; the public tunnel is an outbound connection that forwards a domain to the local listener.",
      "enableGateway": "Enable access gateway",
      "accessMode": "Access mode",
      "modeLocal": "This computer (127.0.0.1)",
      "modeLan": "Local network",
      "modeTailscale": "Tailscale",
      "modeTunnel": "Public tunnel",
      "gatewayPort": "Gateway port (shared by every mode)",
      "targetHost": "DSH target host",
      "targetPort": "DSH original port",
      "targetProtocol": "DSH target protocol",
      "protocolHttp": "HTTP",
      "protocolHttps": "HTTPS",
      "publicBaseUrl": "Public HTTPS URL",
      "trustedProxyCidrs": "Trusted proxy IP/CIDR entries (one per line)",
      "sessionTtlMinutes": "Session lifetime (minutes)",
      "maxRequestBodyBytes": "Maximum request body (bytes)",
      "adminPasswordSecretRef": "Administrator credential reference",
      "tunnelConfiguration": "Tunnel provider",
      "tunnelProvider": "Provider",
      "providerNone": "None",
      "providerFrp": "FRP",
      "providerCustom": "Custom command",
      "frpExecutablePath": "frpc executable path",
      "frpServerAddress": "FRP server address",
      "frpServerPort": "FRP server port",
      "frpAuthMethod": "FRP authentication",
      "authToken": "Token",
      "authOidc": "OIDC",
      "authNone": "None",
      "frpTransport": "FRP transport",
      "transportStcp": "STCP",
      "frpCustomDomain": "Public domain",
      "frpTlsEnabled": "Enable FRP TLS",
      "frpStartWithDsh": "Start tunnel with DSH",
      "frpTokenSecretRef": "FRP token credential reference",
      "frpToken": "New FRP token (leave blank to keep current)",
      "frpStcpSecretRef": "STCP credential reference",
      "frpStcpSecret": "New STCP secret (leave blank to keep current)",
      "customCommand": "Command executable",
      "customArgs": "Arguments (one per line)",
      "saveAndApply": "Save and apply",
      "configurationSaved": "Configuration saved and applied.",
      "invalidPort": "Ports must be integers from 1 through 65535.",
      "invalidSessionTtl": "Session lifetime must be from 5 through 43200 minutes.",
      "invalidBodyLimit": "Request body limit must be from 1024 through 1073741824 bytes.",
      "hostRequired": "The DSH target host is required.",
      "notRunning": "Not running",
      "tunnelRunning": "Running",
      "tunnelStarting": "Starting",
      "tunnelStopped": "Stopped",
      "tunnelFailed": "Failed",
      "accountTitle": "Account",
      "signedInAs": "Signed in as",
      "localOperator": "Local operator",
      "logout": "Sign out",
      "logoutUnavailable": "Cannot sign out: this page was not opened through the gateway, or the session already expired.",
      "adminOnly": "Only an administrator can change access and user settings.",
      "workspaceAssignmentTitle": "Project assignment",
      "workspaceAssignmentBody": "Assign a project to one or more users. A session is never shared on its own: every session in the project is checked by default and you can uncheck the ones to exclude. A subuser cannot open a project that was not assigned.",
      "project": "Project",
      "sessionsToShare": "Sessions to share",
      "assignTo": "Assign to",
      "assignWholeProject": "Assign the whole project",
      "assignWholeProjectHint": "Includes sessions created in this project later; uncheck it to share only the sessions you pick below.",
      "wholeProjectOnly": "Whole project",
      "assignWorkspace": "Assign project",
      "workspaceAssigned": "Project assigned.",
      "workspaceRevoked": "Assignment revoked.",
      "revokeAssignment": "Revoke",
      "noWorkspaces": "No projects in DSH yet. Create one in DSH first.",
      "noGrants": "No project assignments yet.",
      "projectOnly": "Project only",
      "sessionsSharedCount": "{count} sessions shared",
      "sessionsSharedOfTotal": "Shared {shared} of {total} sessions",
      "wholeProjectCount": "Whole project ({count} sessions now)",
      "pagePrev": "Previous",
      "pageNext": "Next",
      "pageOf": "Page {page} of {pages}",
      "adminAlwaysVisible": "Administrators always see every project; no assignment is needed.",
      "subuserNote": "You only see the sessions and projects you created. Access and user settings are maintained by an administrator.",
      "modeDisabled": "Disabled",
      "boundTo": "Bound to",
      "noLanAddress": "No local network address was found. Check that the adapter is connected.",
      "noTailscaleAddress": "No Tailscale address was found. Check that Tailscale is signed in and connected.",
      "accessModeRequired": "Enable at least one access mode.",
      "tunnelNeedsLocal": "The public tunnel forwards to the local listener, so keep the local access mode enabled.",
      "passwordFirst": "Set the administrator password before saving access settings.",
      "publicUrlHttpsRequired": "Public tunnel mode requires an HTTPS public URL.",
      "tunnelProviderRequired": "Public tunnel mode requires a tunnel provider.",
      "frpRequired": "FRP requires the frpc path and server address.",
      "frpTokenRefRequired": "Token authentication requires a credential reference.",
      "frpDomainRequired": "HTTP/HTTPS FRP requires a public domain.",
      "stcpRefRequired": "STCP requires a secret credential reference.",
      "customCommandRequired": "A custom tunnel requires a command executable.",
      "usersTitle": "Users",
      "usersBody": "Manage gateway users. Subusers sign in with their own account and only see their own sessions. Password hashes are never shown.",
      "username": "Username",
      "role": "Role",
      "roleAdmin": "Administrator",
      "roleUser": "Subuser",
      "enabledLabel": "Enabled",
      "disabledLabel": "Disabled",
      "createUser": "Create user",
      "userCreated": "User created.",
      "userUpdated": "User updated.",
      "userDeleted": "User deleted. Their sessions now belong to an administrator.",
      "savePassword": "Save password",
      "disableUser": "Disable",
      "enableUser": "Enable",
      "deleteUser": "Delete",
      "userListTitle": "User list",
      "userListEmpty": "No subusers yet. Create one above.",
      "sessionOwnersTitle": "Session ownership",
      "sessionId": "Session ID",
      "transferTo": "Transfer to",
      "transferOwnership": "Transfer ownership",
      "ownershipTransferred": "Ownership transferred.",
      "ownersEmpty": "No explicit ownership assigned yet. Newly created sessions are assigned to their creator automatically."
    },
    "zh": {
      "title": "\u8FDC\u7A0B\u8BBF\u95EE\u7F51\u5173",
      "summary": "\u7BA1\u7406\u5C40\u57DF\u7F51\u3001Tailscale \u548C\u516C\u7F51\u96A7\u9053\u8BBF\u95EE\u3002\u6240\u6709\u5916\u90E8\u8BF7\u6C42\u90FD\u4F1A\u5148\u7ECF\u8FC7\u767B\u5F55\u7F51\u5173\u3002",
      "safetyBody": "\u8BF7\u52FF\u76F4\u63A5\u66B4\u9732 DSH \u539F\u59CB\u7AEF\u53E3\uFF1B\u5BF9\u5916\u53EA\u5F00\u653E\u6B64\u7F51\u5173\uFF0C\u5E76\u4E3A\u516C\u7F51\u8BBF\u95EE\u542F\u7528 HTTPS\u3002",
      "overviewTitle": "\u8FD0\u884C\u72B6\u6001",
      "gatewayRunning": "\u8BBF\u95EE\u7F51\u5173",
      "administratorReady": "\u7BA1\u7406\u5458\u5BC6\u7801",
      "listenAddress": "\u76D1\u542C\u5730\u5740",
      "tunnelState": "\u516C\u7F51\u96A7\u9053",
      "yes": "\u5DF2\u542F\u7528",
      "no": "\u672A\u542F\u7528",
      "configured": "\u5DF2\u914D\u7F6E",
      "notConfigured": "\u672A\u914D\u7F6E",
      "working": "\u5904\u7406\u4E2D\u2026",
      "refreshStatus": "\u5237\u65B0\u72B6\u6001",
      "discoverNetwork": "\u68C0\u6D4B\u5C40\u57DF\u7F51",
      "detectTailscale": "\u68C0\u6D4B Tailscale",
      "lanFound": "\u53EF\u901A\u8FC7\u4EE5\u4E0B\u5C40\u57DF\u7F51\u5730\u5740\u8BBF\u95EE\uFF1A",
      "lanNotFound": "\u672A\u68C0\u6D4B\u5230\u53EF\u7528\u7684\u5C40\u57DF\u7F51 IPv4 \u5730\u5740\u3002",
      "tailscaleFound": "\u5DF2\u68C0\u6D4B\u5230 Tailscale\uFF1A",
      "tailscaleNotFound": "\u672A\u68C0\u6D4B\u5230\u53EF\u7528\u7684 Tailscale \u5730\u5740\u3002",
      "tailscaleNotInstalled": "\u672A\u5B89\u88C5 Tailscale\uFF0C\u6216 tailscale \u547D\u4EE4\u4E0D\u5728 PATH \u4E2D\u3002",
      "tailscaleDisconnected": "Tailscale \u5DF2\u5B89\u88C5\uFF0C\u4F46\u5F53\u524D\u672A\u8FDE\u63A5\u3002",
      "tunnelTitle": "\u8FDE\u63A5\u4E0E\u4F1A\u8BDD",
      "tunnelBody": "\u542F\u52A8\u6216\u91CD\u542F\u96A7\u9053\u524D\u9700\u5148\u5B8C\u6210\u63D0\u4F9B\u5546\u914D\u7F6E\u3002\u64A4\u9500\u4F1A\u8BDD\u4F1A\u8BA9\u6240\u6709\u8FDC\u7A0B\u8BBE\u5907\u91CD\u65B0\u767B\u5F55\u3002",
      "tunnelNeedsConfiguration": "\u5C1A\u672A\u914D\u7F6E\u96A7\u9053\u63D0\u4F9B\u5546\uFF0C\u8BF7\u5148\u5728\u914D\u7F6E\u6587\u4EF6\u4E2D\u5B8C\u6210\u8BBE\u7F6E\u3002",
      "startTunnel": "\u542F\u52A8\u96A7\u9053",
      "restartTunnel": "\u91CD\u542F\u96A7\u9053",
      "revokeSessions": "\u64A4\u9500\u6240\u6709\u4F1A\u8BDD",
      "tunnelStarted": "\u96A7\u9053\u5DF2\u542F\u52A8\u3002",
      "tunnelRestarted": "\u96A7\u9053\u5DF2\u91CD\u542F\u3002",
      "sessionsRevoked": "\u6240\u6709\u8FDC\u7A0B\u4F1A\u8BDD\u5DF2\u64A4\u9500\u3002",
      "initializePasswordTitle": "\u8BBE\u7F6E\u521D\u59CB\u7BA1\u7406\u5458\u5BC6\u7801",
      "initializePasswordBody": "\u9996\u6B21\u4F7F\u7528\u65E0\u9700\u5F53\u524D\u5BC6\u7801\u3002\u8BF7\u8BBE\u7F6E\u81F3\u5C11 10 \u4E2A\u5B57\u7B26\u7684\u5BC6\u7801\uFF0C\u4FDD\u5B58\u540E\u5373\u53EF\u542F\u7528\u8FDC\u7A0B\u8BBF\u95EE\u3002",
      "initializePassword": "\u8BBE\u7F6E\u5BC6\u7801",
      "passwordInitialized": "\u7BA1\u7406\u5458\u5BC6\u7801\u5DF2\u8BBE\u7F6E\u3002",
      "changePasswordTitle": "\u4FEE\u6539\u7BA1\u7406\u5458\u5BC6\u7801",
      "changePasswordBody": "\u9A8C\u8BC1\u5F53\u524D\u5BC6\u7801\u540E\u4FDD\u5B58\u65B0\u5BC6\u7801\uFF0C\u5E76\u64A4\u9500\u6240\u6709\u8FDC\u7A0B\u4F1A\u8BDD\u3002",
      "currentPassword": "\u5F53\u524D\u5BC6\u7801",
      "newPassword": "\u65B0\u5BC6\u7801\uFF08\u81F3\u5C11 10 \u4E2A\u5B57\u7B26\uFF09",
      "confirmPassword": "\u786E\u8BA4\u65B0\u5BC6\u7801",
      "changePassword": "\u4FEE\u6539\u5BC6\u7801",
      "passwordTooShort": "\u65B0\u5BC6\u7801\u81F3\u5C11\u9700\u8981 10 \u4E2A\u5B57\u7B26\u3002",
      "passwordMismatch": "\u4E24\u6B21\u8F93\u5165\u7684\u65B0\u5BC6\u7801\u4E0D\u4E00\u81F4\u3002",
      "passwordChanged": "\u5BC6\u7801\u5DF2\u4FEE\u6539\uFF0C\u6240\u6709\u8FDC\u7A0B\u4F1A\u8BDD\u5DF2\u64A4\u9500\u3002",
      "configurationTitle": "\u8BBF\u95EE\u914D\u7F6E",
      "configurationBody": "\u56DB\u79CD\u8BBF\u95EE\u65B9\u5F0F\u53EF\u72EC\u7ACB\u542F\u505C\u3001\u5B9E\u65F6\u751F\u6548\uFF0C\u5171\u7528\u540C\u4E00\u4E2A\u7AEF\u53E3\u53F7\u3002\u672C\u673A/\u5C40\u57DF\u7F51/Tailscale \u662F\u672C\u5730\u76D1\u542C\uFF0C\u5404\u81EA\u7ED1\u5B9A\u5BF9\u5E94\u7F51\u5361\uFF1B\u516C\u7F51\u96A7\u9053\u662F\u51FA\u7AD9\u8FDE\u63A5\uFF0C\u628A\u57DF\u540D\u6D41\u91CF\u8F6C\u53D1\u5230\u672C\u673A\u76D1\u542C\u3002",
      "enableGateway": "\u542F\u7528\u8BBF\u95EE\u7F51\u5173",
      "accessMode": "\u8BBF\u95EE\u65B9\u5F0F",
      "modeLocal": "\u672C\u673A\uFF08127.0.0.1\uFF09",
      "modeLan": "\u5C40\u57DF\u7F51",
      "modeTailscale": "Tailscale",
      "modeTunnel": "\u516C\u7F51\u96A7\u9053",
      "gatewayPort": "\u7F51\u5173\u7AEF\u53E3\uFF08\u6240\u6709\u65B9\u5F0F\u5171\u7528\uFF09",
      "targetHost": "DSH \u76EE\u6807\u4E3B\u673A",
      "targetPort": "DSH \u539F\u59CB\u7AEF\u53E3",
      "targetProtocol": "DSH \u76EE\u6807\u534F\u8BAE",
      "protocolHttp": "HTTP",
      "protocolHttps": "HTTPS",
      "publicBaseUrl": "\u516C\u7F51 HTTPS \u5730\u5740",
      "trustedProxyCidrs": "\u53EF\u4FE1\u4EE3\u7406 IP/CIDR\uFF08\u6BCF\u884C\u4E00\u6761\uFF09",
      "sessionTtlMinutes": "\u4F1A\u8BDD\u6709\u6548\u671F\uFF08\u5206\u949F\uFF09",
      "maxRequestBodyBytes": "\u8BF7\u6C42\u4F53\u4E0A\u9650\uFF08\u5B57\u8282\uFF09",
      "adminPasswordSecretRef": "\u7BA1\u7406\u5458\u51ED\u636E\u5F15\u7528",
      "tunnelConfiguration": "\u96A7\u9053\u63D0\u4F9B\u5546",
      "tunnelProvider": "\u63D0\u4F9B\u5546",
      "providerNone": "\u4E0D\u4F7F\u7528",
      "providerFrp": "FRP",
      "providerCustom": "\u81EA\u5B9A\u4E49\u547D\u4EE4",
      "frpExecutablePath": "frpc \u7A0B\u5E8F\u8DEF\u5F84",
      "frpServerAddress": "FRP \u670D\u52A1\u5668\u5730\u5740",
      "frpServerPort": "FRP \u670D\u52A1\u5668\u7AEF\u53E3",
      "frpAuthMethod": "FRP \u8BA4\u8BC1\u65B9\u5F0F",
      "authToken": "Token",
      "authOidc": "OIDC",
      "authNone": "\u65E0\u8BA4\u8BC1",
      "frpTransport": "FRP \u4F20\u8F93\u7C7B\u578B",
      "transportStcp": "STCP",
      "frpCustomDomain": "\u516C\u7F51\u57DF\u540D",
      "frpTlsEnabled": "\u542F\u7528 FRP TLS",
      "frpStartWithDsh": "\u968F DSH \u542F\u52A8\u96A7\u9053",
      "frpTokenSecretRef": "FRP Token \u51ED\u636E\u5F15\u7528",
      "frpToken": "\u65B0 FRP Token\uFF08\u7559\u7A7A\u5219\u4FDD\u7559\uFF09",
      "frpStcpSecretRef": "STCP \u51ED\u636E\u5F15\u7528",
      "frpStcpSecret": "\u65B0 STCP \u5BC6\u94A5\uFF08\u7559\u7A7A\u5219\u4FDD\u7559\uFF09",
      "customCommand": "\u547D\u4EE4\u7A0B\u5E8F",
      "customArgs": "\u547D\u4EE4\u53C2\u6570\uFF08\u6BCF\u884C\u4E00\u9879\uFF09",
      "saveAndApply": "\u4FDD\u5B58\u5E76\u5E94\u7528",
      "configurationSaved": "\u914D\u7F6E\u5DF2\u4FDD\u5B58\u5E76\u5E94\u7528\u3002",
      "invalidPort": "\u7AEF\u53E3\u5FC5\u987B\u662F 1\u201365535 \u4E4B\u95F4\u7684\u6574\u6570\u3002",
      "invalidSessionTtl": "\u4F1A\u8BDD\u6709\u6548\u671F\u5FC5\u987B\u662F 5\u201343200 \u5206\u949F\u3002",
      "invalidBodyLimit": "\u8BF7\u6C42\u4F53\u4E0A\u9650\u5FC5\u987B\u662F 1024\u20131073741824 \u5B57\u8282\u3002",
      "hostRequired": "DSH \u76EE\u6807\u4E3B\u673A\u4E0D\u80FD\u4E3A\u7A7A\u3002",
      "notRunning": "\u672A\u8FD0\u884C",
      "tunnelRunning": "\u8FD0\u884C\u4E2D",
      "tunnelStarting": "\u542F\u52A8\u4E2D",
      "tunnelStopped": "\u5DF2\u505C\u6B62",
      "tunnelFailed": "\u542F\u52A8\u5931\u8D25",
      "accountTitle": "\u8D26\u6237",
      "signedInAs": "\u5F53\u524D\u767B\u5F55",
      "localOperator": "\u672C\u673A\u64CD\u4F5C\u5458",
      "logout": "\u9000\u51FA\u767B\u5F55",
      "logoutUnavailable": "\u65E0\u6CD5\u9000\u51FA\u767B\u5F55\uFF1A\u5F53\u524D\u9875\u9762\u4E0D\u662F\u901A\u8FC7\u8BBF\u95EE\u7F51\u5173\u6253\u5F00\u7684\uFF0C\u6216\u4F1A\u8BDD\u5DF2\u5931\u6548\u3002",
      "adminOnly": "\u53EA\u6709\u7BA1\u7406\u5458\u53EF\u4EE5\u4FEE\u6539\u8BBF\u95EE\u4E0E\u7528\u6237\u8BBE\u7F6E\u3002",
      "workspaceAssignmentTitle": "\u9879\u76EE\u5206\u914D",
      "workspaceAssignmentBody": "\u628A\u9879\u76EE\u5206\u914D\u7ED9\u4E00\u4E2A\u6216\u591A\u4E2A\u7528\u6237\u3002\u4F1A\u8BDD\u4E0D\u80FD\u8131\u79BB\u9879\u76EE\u5355\u72EC\u5206\u914D\uFF1A\u5206\u914D\u65F6\u9ED8\u8BA4\u52FE\u9009\u9879\u76EE\u5185\u5168\u90E8\u4F1A\u8BDD\uFF0C\u53D6\u6D88\u52FE\u9009\u5373\u53EF\u6392\u9664\u4E2A\u522B\u4F1A\u8BDD\u3002\u672A\u5206\u914D\u7684\u9879\u76EE\uFF0C\u7528\u6237\u65E0\u6CD5\u6253\u5F00\u3002",
      "project": "\u9879\u76EE",
      "sessionsToShare": "\u5171\u4EAB\u7684\u4F1A\u8BDD",
      "assignTo": "\u5206\u914D\u7ED9",
      "assignWholeProject": "\u5206\u914D\u6574\u4E2A\u9879\u76EE",
      "assignWholeProjectHint": "\u542B\u9879\u76EE\u91CC\u4EE5\u540E\u65B0\u5EFA\u7684\u4F1A\u8BDD\uFF1B\u4E0D\u52FE\u9009\u5219\u53EA\u5206\u4EAB\u4E0B\u9762\u52FE\u9009\u7684\u5F53\u524D\u4F1A\u8BDD\u3002",
      "wholeProjectOnly": "\u6574\u4E2A\u9879\u76EE",
      "assignWorkspace": "\u5206\u914D\u9879\u76EE",
      "workspaceAssigned": "\u9879\u76EE\u5DF2\u5206\u914D\u3002",
      "workspaceRevoked": "\u5DF2\u53D6\u6D88\u5206\u914D\u3002",
      "revokeAssignment": "\u53D6\u6D88\u5206\u914D",
      "noWorkspaces": "DSH \u4E2D\u6682\u65E0\u9879\u76EE\uFF0C\u5148\u5728 DSH \u91CC\u521B\u5EFA\u9879\u76EE\u3002",
      "noGrants": "\u6682\u65E0\u9879\u76EE\u5206\u914D\u3002",
      "projectOnly": "\u4EC5\u9879\u76EE",
      "sessionsSharedCount": "\u5171\u4EAB {count} \u4E2A\u4F1A\u8BDD",
      "sessionsSharedOfTotal": "\u5DF2\u5171\u4EAB {shared}/{total} \u4E2A\u4F1A\u8BDD",
      "wholeProjectCount": "\u6574\u4E2A\u9879\u76EE\uFF08\u5F53\u524D {count} \u4E2A\u4F1A\u8BDD\uFF09",
      "pagePrev": "\u4E0A\u4E00\u9875",
      "pageNext": "\u4E0B\u4E00\u9875",
      "pageOf": "\u7B2C {page}/{pages} \u9875",
      "adminAlwaysVisible": "\u7BA1\u7406\u5458\u59CB\u7EC8\u53EF\u89C1\u5168\u90E8\u9879\u76EE\uFF0C\u4E0D\u9700\u8981\u5206\u914D\u3002",
      "subuserNote": "\u4F60\u53EA\u80FD\u770B\u5230\u81EA\u5DF1\u521B\u5EFA\u7684\u4F1A\u8BDD\u4E0E\u9879\u76EE\u3002\u8BBF\u95EE\u4E0E\u7528\u6237\u8BBE\u7F6E\u7531\u7BA1\u7406\u5458\u7EF4\u62A4\u3002",
      "modeDisabled": "\u672A\u542F\u7528",
      "boundTo": "\u5DF2\u7ED1\u5B9A",
      "noLanAddress": "\u672A\u627E\u5230\u5C40\u57DF\u7F51\u5730\u5740\uFF0C\u8BF7\u786E\u8BA4\u7F51\u5361\u5DF2\u8FDE\u63A5\u3002",
      "noTailscaleAddress": "\u672A\u627E\u5230 Tailscale \u5730\u5740\uFF0C\u8BF7\u786E\u8BA4 Tailscale \u5DF2\u767B\u5F55\u4E14\u5DF2\u8FDE\u63A5\u3002",
      "accessModeRequired": "\u81F3\u5C11\u542F\u7528\u4E00\u79CD\u8BBF\u95EE\u65B9\u5F0F\u3002",
      "tunnelNeedsLocal": "\u516C\u7F51\u96A7\u9053\u9700\u8981\u672C\u673A\u76D1\u542C\u4F5C\u4E3A\u8F6C\u53D1\u76EE\u6807\uFF0C\u8BF7\u4FDD\u6301\u672C\u673A\u8BBF\u95EE\u65B9\u5F0F\u542F\u7528\u3002",
      "passwordFirst": "\u8BF7\u5148\u8BBE\u7F6E\u7BA1\u7406\u5458\u5BC6\u7801\uFF0C\u518D\u4FDD\u5B58\u8BBF\u95EE\u914D\u7F6E\u3002",
      "publicUrlHttpsRequired": "\u516C\u7F51\u96A7\u9053\u6A21\u5F0F\u5FC5\u987B\u586B\u5199 HTTPS \u516C\u7F51\u5730\u5740\u3002",
      "tunnelProviderRequired": "\u516C\u7F51\u96A7\u9053\u6A21\u5F0F\u5FC5\u987B\u9009\u62E9\u96A7\u9053\u63D0\u4F9B\u5546\u3002",
      "frpRequired": "FRP \u9700\u8981\u586B\u5199 frpc \u8DEF\u5F84\u548C\u670D\u52A1\u5668\u5730\u5740\u3002",
      "frpTokenRefRequired": "Token \u8BA4\u8BC1\u9700\u8981\u586B\u5199\u51ED\u636E\u5F15\u7528\u3002",
      "frpDomainRequired": "HTTP/HTTPS FRP \u9700\u8981\u586B\u5199\u516C\u7F51\u57DF\u540D\u3002",
      "stcpRefRequired": "STCP \u9700\u8981\u586B\u5199\u5BC6\u94A5\u51ED\u636E\u5F15\u7528\u3002",
      "customCommandRequired": "\u81EA\u5B9A\u4E49\u96A7\u9053\u9700\u8981\u586B\u5199\u547D\u4EE4\u7A0B\u5E8F\u3002",
      "usersTitle": "\u7528\u6237",
      "usersBody": "\u7BA1\u7406\u7F51\u5173\u7528\u6237\u3002\u5B50\u7528\u6237\u7528\u81EA\u5DF1\u7684\u8D26\u53F7\u767B\u5F55\uFF0C\u53EA\u80FD\u770B\u5230\u81EA\u5DF1\u7684\u4F1A\u8BDD\u3002\u5BC6\u7801\u54C8\u5E0C\u4E0D\u4F1A\u663E\u793A\u3002",
      "username": "\u7528\u6237\u540D",
      "role": "\u89D2\u8272",
      "roleAdmin": "\u7BA1\u7406\u5458",
      "roleUser": "\u5B50\u7528\u6237",
      "enabledLabel": "\u5DF2\u542F\u7528",
      "disabledLabel": "\u5DF2\u7981\u7528",
      "createUser": "\u521B\u5EFA\u7528\u6237",
      "userCreated": "\u7528\u6237\u5DF2\u521B\u5EFA\u3002",
      "userUpdated": "\u7528\u6237\u5DF2\u66F4\u65B0\u3002",
      "userDeleted": "\u7528\u6237\u5DF2\u5220\u9664\uFF0C\u5176\u4F1A\u8BDD\u5DF2\u8F6C\u7ED9\u7BA1\u7406\u5458\u3002",
      "savePassword": "\u4FDD\u5B58\u5BC6\u7801",
      "disableUser": "\u7981\u7528",
      "enableUser": "\u542F\u7528",
      "deleteUser": "\u5220\u9664",
      "userListTitle": "\u7528\u6237\u5217\u8868",
      "userListEmpty": "\u6682\u65E0\u5B50\u7528\u6237\uFF0C\u5728\u4E0A\u65B9\u521B\u5EFA\u4E00\u4E2A\u3002",
      "sessionOwnersTitle": "\u4F1A\u8BDD\u5F52\u5C5E",
      "sessionId": "\u4F1A\u8BDD ID",
      "transferTo": "\u8F6C\u79FB\u7ED9",
      "transferOwnership": "\u8F6C\u79FB\u5F52\u5C5E",
      "ownershipTransferred": "\u5F52\u5C5E\u5DF2\u8F6C\u79FB\u3002",
      "ownersEmpty": "\u6682\u65E0\u663E\u5F0F\u5F52\u5C5E\u3002\u65B0\u521B\u5EFA\u7684\u4F1A\u8BDD\u4F1A\u81EA\u52A8\u5F52\u5230\u521B\u5EFA\u8005\u3002"
    }
  };

  // src/version.generated.ts
  var pluginVersion = "0.3.10";

  // src/client-module.ts
  var sectionId = "dsh-remote-access";
  var remoteNamespace = "dshRemoteAccess";
  var defaults = {
    enabled: false,
    local: true,
    lan: false,
    tailscale: false,
    tunnelEnabled: false,
    listenPort: "4173",
    targetHost: "127.0.0.1",
    targetPort: "3080",
    targetProtocol: "http",
    publicBaseUrl: "",
    trustedProxyCidrs: "",
    sessionTtlMinutes: "1440",
    maxRequestBodyBytes: "52428800",
    adminPasswordSecretRef: "DSH_REMOTE_ADMIN_HASH",
    tunnelProvider: "none",
    frpExecutablePath: "",
    frpServerAddress: "",
    frpServerPort: "7000",
    frpAuthMethod: "token",
    frpTokenSecretRef: "DSH_REMOTE_FRP_TOKEN",
    frpToken: "",
    frpStcpSecretRef: "DSH_REMOTE_FRP_STCP_SECRET",
    frpStcpSecret: "",
    frpTransport: "https",
    frpCustomDomain: "",
    frpTlsEnabled: true,
    frpStartWithDsh: false,
    customCommand: "",
    customArgs: ""
  };
  var css = `
.dra-page{max-width:760px;display:flex;flex-direction:column;color:var(--dsw-alias-label-primary)}
.dra-heading{margin:0;font-size:18px;font-weight:600;line-height:26px}
.dra-headingRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dra-intro{margin:6px 0 0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary)}
.dra-note{margin:12px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dra-group{display:flex;flex-direction:column;margin-top:26px}
.dra-groupTitle{margin:0 0 2px;font-size:15px;font-weight:600;line-height:22px}
.dra-groupDesc{margin:2px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dra-group>*{border-bottom:.5px solid var(--dsw-alias-border-l2)}
.dra-group>:last-child{border-bottom:0}
.dra-row{display:flex;align-items:center;gap:8px;padding:16px 0}
.dra-rowText{display:flex;flex-direction:column;flex:1;gap:4px;min-width:0;padding-right:24px}
.dra-title{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary)}
.dra-desc{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.dra-control{display:inline-flex;align-items:center;gap:8px;flex:0 0 auto}
.dra-value{font-size:14px;line-height:22px;color:var(--dsw-alias-label-secondary);text-align:right;overflow-wrap:anywhere}
.dra-tag{display:inline-flex;align-items:center;border-radius:999px;padding:1px 8px;font-size:11px;line-height:17px;font-weight:500;white-space:nowrap;border:.5px solid var(--dsw-alias-border-l4);color:var(--dsw-alias-label-tertiary)}
.dra-tag[data-tone=success]{border-color:transparent;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent);color:var(--dsw-alias-state-success-primary)}
.dra-tag[data-tone=warn]{border-color:transparent;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);color:var(--dsw-alias-state-warn-primary)}
.dra-switch{box-sizing:border-box;position:relative;flex:0 0 auto;width:36px;height:20px;padding:2px;border:0;border-radius:999px;background:var(--dsw-alias-border-l3);cursor:pointer}
.dra-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary)}
.dra-switch:disabled{cursor:default;opacity:.5}
.dra-switch:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dra-thumb{display:block;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-primary-foreground);transition:transform .12s ease}
.dra-switch[aria-checked=false] .dra-thumb{background:var(--dsw-alias-switch-thumb)}
.dra-switch[aria-checked=true] .dra-thumb{transform:translate(16px)}
.dra-field{display:flex;flex-direction:column;gap:6px;padding:12px 0}
.dra-label{font-size:13px;font-weight:500;line-height:1.5;color:var(--dsw-alias-label-primary)}
.dra-input{box-sizing:border-box;width:100%;height:34px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-3);font:inherit;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary)}
.dra-input:disabled{opacity:.5;cursor:not-allowed}
.dra-input:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px}
textarea.dra-input{height:auto;min-height:76px;padding:8px 12px;resize:vertical;font-family:inherit}
select.dra-input{appearance:auto}
.dra-inputSm{width:170px}
.dra-hint{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.dra-hint[data-tone=warn]{color:var(--dsw-alias-state-warn-primary)}
.dra-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:16px 0}
.dra-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;height:36px;padding:0 14px;border:none;border-radius:var(--dsw-radius-md);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;cursor:pointer}
.dra-btn:disabled{cursor:not-allowed;opacity:.4}
.dra-btn:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dra-btnPrimary{background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground)}
.dra-btnOutline{box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l3)}
.dra-btnSm{height:28px;padding:0 10px;border-radius:var(--dsw-radius-sm);font-size:12px;line-height:18px}
@media(hover:hover){.dra-btnPrimary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}.dra-btn:not(.dra-btnPrimary):hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}
.dra-btn:active:not(:disabled){background:var(--dsw-alias-interactive-bg-active)}
.dra-status{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.dra-status[data-tone=success]{color:var(--dsw-alias-state-success-primary)}
.dra-status[data-tone=error]{color:var(--dsw-alias-state-error-primary)}
.dra-empty{margin:0;padding:16px 0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary)}
.dra-row input[type=checkbox]{width:16px;height:16px;flex:none;accent-color:var(--dsw-alias-brand-primary)}
.dra-owner{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
`;
  function objectOf(value) {
    return value && typeof value === "object" ? value : {};
  }
  function text(value, fallback = "") {
    return typeof value === "string" ? value : fallback;
  }
  function validateForm(form, administratorConfigured, t) {
    const portKeys = ["listenPort", "targetPort", ...form.tunnelProvider === "frp" ? ["frpServerPort"] : []];
    if (portKeys.some((key) => !Number.isInteger(Number(form[key])) || Number(form[key]) < 1 || Number(form[key]) > 65535)) return t("invalidPort");
    const ttl = Number(form.sessionTtlMinutes);
    if (!Number.isInteger(ttl) || ttl < 5 || ttl > 43200) return t("invalidSessionTtl");
    const body = Number(form.maxRequestBodyBytes);
    if (!Number.isInteger(body) || body < 1024 || body > 1073741824) return t("invalidBodyLimit");
    if (!String(form.targetHost).trim()) return t("hostRequired");
    if (!administratorConfigured) return t("passwordFirst");
    if (!(form.local || form.lan || form.tailscale || form.tunnelEnabled)) return t("accessModeRequired");
    if (form.tunnelEnabled && !form.local) return t("tunnelNeedsLocal");
    if (form.tunnelEnabled && !String(form.publicBaseUrl).startsWith("https://")) return t("publicUrlHttpsRequired");
    if (form.tunnelEnabled && form.tunnelProvider === "none") return t("tunnelProviderRequired");
    if (form.tunnelProvider === "frp" && (!form.frpExecutablePath || !form.frpServerAddress)) return t("frpRequired");
    if (form.tunnelProvider === "frp" && form.frpAuthMethod === "token" && !form.frpTokenSecretRef) return t("frpTokenRefRequired");
    if (form.tunnelProvider === "frp" && form.frpTransport !== "stcp" && !form.frpCustomDomain) return t("frpDomainRequired");
    if (form.tunnelProvider === "frp" && form.frpTransport === "stcp" && !form.frpStcpSecretRef) return t("stcpRefRequired");
    if (form.tunnelProvider === "custom" && !String(form.customCommand).trim()) return t("customCommandRequired");
    return void 0;
  }
  function SettingsSection({ t, call, React }) {
    const h = React.createElement;
    const [status, setStatus] = React.useState({});
    const [form, setForm] = React.useState({ ...defaults });
    const [busy, setBusy] = React.useState("");
    const [feedback, setFeedback] = React.useState(void 0);
    const [feedbackArea, setFeedbackArea] = React.useState("overview");
    const [currentPassword, setCurrentPassword] = React.useState("");
    const [newPassword, setNewPassword] = React.useState("");
    const [confirmPassword, setConfirmPassword] = React.useState("");
    const [identity, setIdentity] = React.useState(void 0);
    React.useEffect(() => {
      void (async () => {
        try {
          const response = await fetch("/_dsh_remote/session", { credentials: "same-origin" });
          if (!response.ok) {
            setIdentity("local");
            return;
          }
          const body = objectOf(await response.json());
          const user = objectOf(body.user);
          setIdentity({ username: text(user.username, "admin"), role: user.role === "user" ? "user" : "admin", csrfToken: text(body.csrfToken) });
        } catch {
          setIdentity("local");
        }
      })();
    }, []);
    const isAdmin = identity === "local" || !!identity && identity.role === "admin";
    const logout = React.useCallback(async () => {
      setFeedbackArea("account");
      setBusy("logout");
      setFeedback(void 0);
      try {
        let csrfToken = identity && identity !== "local" ? identity.csrfToken : "";
        if (!csrfToken) {
          const session = await fetch("/_dsh_remote/session", { credentials: "same-origin" });
          if (session.ok) csrfToken = text(objectOf(await session.json()).csrfToken);
        }
        if (!csrfToken) {
          setFeedback({ tone: "error", message: t("logoutUnavailable") });
          return;
        }
        const response = await fetch("/_dsh_remote/logout", { method: "POST", credentials: "same-origin", headers: { "x-csrf-token": csrfToken } });
        if (response.ok) {
          window.location.replace("/_dsh_remote/login");
          return;
        }
        setFeedback({ tone: "error", message: t("logoutUnavailable") });
      } catch {
        setFeedback({ tone: "error", message: t("logoutUnavailable") });
      } finally {
        setBusy("");
      }
    }, [identity, t]);
    const set = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
    const populate = (value) => {
      const c = objectOf(value.configured), target = objectOf(c.target), frp = objectOf(c.frp), command = objectOf(c.customCommand), listeners = objectOf(c.listeners);
      setStatus(value);
      setForm((previous) => ({ ...previous, enabled: c.enabled === true, local: listeners.local === true, lan: listeners.lan === true, tailscale: listeners.tailscale === true, tunnelEnabled: c.tunnelEnabled === true, listenPort: String(c.listenPort ?? 4173), targetHost: text(target.host, "127.0.0.1"), targetPort: String(target.port ?? 3080), targetProtocol: text(target.protocol, "http"), publicBaseUrl: text(c.publicBaseUrl), trustedProxyCidrs: Array.isArray(c.trustedProxyCidrs) ? c.trustedProxyCidrs.join("\n") : "", sessionTtlMinutes: String(c.sessionTtlMinutes ?? 1440), maxRequestBodyBytes: String(c.maxRequestBodyBytes ?? 52428800), adminPasswordSecretRef: text(c.adminPasswordSecretRef, "DSH_REMOTE_ADMIN_HASH"), tunnelProvider: c.frp ? "frp" : c.customCommandEnabled ? "custom" : "none", frpExecutablePath: text(frp.executablePath), frpServerAddress: text(frp.serverAddress), frpServerPort: String(frp.serverPort ?? 7e3), frpAuthMethod: text(frp.authMethod, "token"), frpTokenSecretRef: text(frp.tokenSecretRef, "DSH_REMOTE_FRP_TOKEN"), frpStcpSecretRef: text(frp.stcpSecretRef, "DSH_REMOTE_FRP_STCP_SECRET"), frpTransport: text(frp.transport, "https"), frpCustomDomain: text(frp.customDomain), frpTlsEnabled: frp.tlsEnabled !== false, frpStartWithDsh: frp.startWithDsh === true, customCommand: text(command.command), customArgs: Array.isArray(command.args) ? command.args.join("\n") : "" }));
    };
    const invoke = React.useCallback(async (method) => {
      setFeedbackArea(method === "discoverNetwork" ? "lan" : method === "detectTailscale" ? "tailscale" : "overview");
      setBusy(method);
      setFeedback(void 0);
      try {
        const value = objectOf(await call(method));
        if (method === "status") populate(value);
        else if (method === "discoverNetwork") {
          const addresses = Array.isArray(value.lanIpv4) ? value.lanIpv4.join("\u3001") : "";
          setFeedback({ tone: "success", message: addresses ? `${t("lanFound")} ${addresses}:${String(value.gatewayPort ?? "")}` : t("lanNotFound") });
        } else if (method === "detectTailscale") {
          const details = [value.magicDnsName, ...value.ipv4 ?? [], ...value.ipv6 ?? []].filter(Boolean).join(" \xB7 ");
          setFeedback({ tone: value.connected ? "success" : "error", message: value.installed === false ? t("tailscaleNotInstalled") : value.connected === false ? t("tailscaleDisconnected") : `${t("tailscaleFound")} ${details}` });
        } else {
          setFeedback({ tone: "success", message: t(method === "revokeAllSessions" ? "sessionsRevoked" : method === "restartTunnel" ? "tunnelRestarted" : "tunnelStarted") });
        }
      } catch (error) {
        setFeedback({ tone: "error", message: error instanceof Error ? error.message : String(error) });
      } finally {
        setBusy("");
      }
    }, [call, t]);
    React.useEffect(() => {
      if (isAdmin) void invoke("status");
    }, [invoke, isAdmin]);
    const save = React.useCallback(async () => {
      setFeedbackArea("save");
      const validationError = validateForm(form, !!status.administratorConfigured, t);
      if (validationError) {
        setFeedback({ tone: "error", message: validationError });
        return;
      }
      setBusy("saveConfig");
      setFeedback(void 0);
      try {
        const tunnelProvider = String(form.tunnelProvider);
        const frp = tunnelProvider === "frp" ? { executablePath: form.frpExecutablePath, serverAddress: form.frpServerAddress, serverPort: Number(form.frpServerPort), authMethod: form.frpAuthMethod, tokenSecretRef: form.frpAuthMethod === "token" ? form.frpTokenSecretRef : void 0, stcpSecretRef: form.frpTransport === "stcp" ? form.frpStcpSecretRef : void 0, transport: form.frpTransport, customDomain: form.frpTransport === "stcp" ? void 0 : form.frpCustomDomain, tlsEnabled: form.frpTlsEnabled, startWithDsh: form.frpStartWithDsh } : void 0;
        const config = { enabled: form.enabled, listeners: { local: form.local === true, lan: form.lan === true, tailscale: form.tailscale === true }, tunnelEnabled: form.tunnelEnabled === true, listenPort: Number(form.listenPort), target: { host: form.targetHost, port: Number(form.targetPort), protocol: form.targetProtocol }, publicBaseUrl: form.publicBaseUrl || void 0, trustedProxyCidrs: String(form.trustedProxyCidrs).split(/\r?\n|,/).map((v) => v.trim()).filter(Boolean), sessionTtlMinutes: Number(form.sessionTtlMinutes), maxRequestBodyBytes: Number(form.maxRequestBodyBytes), adminPasswordSecretRef: form.adminPasswordSecretRef, frp, customCommandEnabled: tunnelProvider === "custom", customCommand: tunnelProvider === "custom" ? { command: form.customCommand, args: String(form.customArgs).split(/\r?\n/).filter(Boolean) } : void 0 };
        await call("saveCommonConfig", { request: { config, secrets: { frpToken: form.frpToken, stcpSecret: form.frpStcpSecret } } });
        setFeedback({ tone: "success", message: t("configurationSaved") });
        try {
          populate(objectOf(await call("status")));
        } catch {
          setStatus((previous) => ({ ...previous, configured: config, running: config.enabled }));
        }
      } catch (error) {
        setFeedback({ tone: "error", message: error instanceof Error ? error.message : String(error) });
      } finally {
        setBusy("");
      }
    }, [call, form, status.administratorConfigured, t]);
    const changePassword = React.useCallback(async () => {
      if (newPassword.length < 10 || newPassword !== confirmPassword) {
        setFeedbackArea("password");
        setFeedback({ tone: "error", message: t(newPassword.length < 10 ? "passwordTooShort" : "passwordMismatch") });
        return;
      }
      setFeedbackArea("password");
      setBusy("password");
      setFeedback(void 0);
      try {
        await call("changePassword", { request: { currentPassword, newPassword } });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setFeedback({ tone: "success", message: t(status.administratorConfigured ? "passwordChanged" : "passwordInitialized") });
        populate(objectOf(await call("status")));
      } catch (error) {
        setFeedback({ tone: "error", message: error instanceof Error ? error.message : String(error) });
      } finally {
        setBusy("");
      }
    }, [call, confirmPassword, currentPassword, newPassword, status.administratorConfigured, t]);
    const areaFeedback = (area) => feedback && feedbackArea === area ? h("p", { className: "dra-status", "data-tone": feedback.tone, role: feedback.tone === "error" ? "alert" : "status", key: `fb-${area}` }, feedback.message) : null;
    const button = (label, onClick, options = {}) => h("button", {
      type: "button",
      key: options.key ?? label,
      className: `dra-btn${options.primary ? " dra-btnPrimary" : ""}${options.outline ? " dra-btnOutline" : ""}${options.small ? " dra-btnSm" : ""}`,
      disabled: options.disabled ?? !!busy,
      onClick
    }, t(label));
    const tag = (value, tone) => h("span", { className: "dra-tag", "data-tone": tone, key: value }, value);
    const row = (label, description, control, key = label) => h(
      "div",
      { className: "dra-row", key },
      h("div", { className: "dra-rowText" }, h("span", { className: "dra-title" }, t(label)), description ? h("p", { className: "dra-desc" }, description) : null),
      control ? h("div", { className: "dra-control" }, control) : null
    );
    const switchControl = (key, label, extra) => h(
      "div",
      { className: "dra-control" },
      extra ? extra : null,
      h("button", {
        type: "button",
        role: "switch",
        "aria-checked": form[key] === true,
        "aria-label": t(label),
        className: "dra-switch",
        disabled: !!busy,
        onClick: () => set(key, form[key] !== true)
      }, h("span", { className: "dra-thumb" }))
    );
    const field = (key, label, options = {}) => h(
      "div",
      { className: "dra-field", key },
      h("label", { className: "dra-label", htmlFor: `dra-${key}` }, t(label)),
      h("input", {
        id: `dra-${key}`,
        className: "dra-input",
        type: options.type ?? "text",
        placeholder: options.placeholder,
        value: String(form[key] ?? ""),
        disabled: !!busy,
        onWheel: options.type === "number" ? (e) => e.currentTarget.blur() : void 0,
        onChange: (e) => set(key, e.target.value)
      }),
      options.hint ? h("p", { className: "dra-hint" }, t(options.hint)) : null
    );
    const selectField = (key, label, options) => h(
      "div",
      { className: "dra-field", key },
      h("label", { className: "dra-label", htmlFor: `dra-${key}` }, t(label)),
      h(
        "select",
        { id: `dra-${key}`, className: "dra-input", value: String(form[key] ?? ""), disabled: !!busy, onChange: (e) => set(key, e.target.value) },
        ...options.map(([value, labelKey]) => h("option", { value, key: value }, t(labelKey)))
      )
    );
    const textArea = (key, label) => h(
      "div",
      { className: "dra-field", key },
      h("label", { className: "dra-label", htmlFor: `dra-${key}` }, t(label)),
      h("textarea", { id: `dra-${key}`, className: "dra-input", value: String(form[key] ?? ""), disabled: !!busy, onChange: (e) => set(key, e.target.value) })
    );
    const passwordInput = (value, onChange, id) => h("input", {
      id,
      className: "dra-input",
      type: "password",
      autoComplete: "new-password",
      value,
      disabled: !!busy,
      onChange: (e) => onChange(e.target.value)
    });
    const liveAddresses = Array.isArray(status.addresses) ? status.addresses : [];
    const isTailscale = (address) => {
      const [first, second] = address.split(".").map(Number);
      return first === 100 && second >= 64 && second <= 127;
    };
    const addressesFor = (kind) => liveAddresses.filter((address) => kind === "local" ? address === "127.0.0.1" : kind === "tailscale" ? isTailscale(address) : address !== "127.0.0.1" && !isTailscale(address));
    const modeHint = (kind, on) => {
      const found = addressesFor(kind);
      if (!on) return t("modeDisabled");
      if (!status.running) return t("notRunning");
      if (!found.length) return t(kind === "tailscale" ? "noTailscaleAddress" : "noLanAddress");
      return `${t("boundTo")} ${found.map((address) => `${address}:${String(form.listenPort)}`).join("\u3001")}`;
    };
    const tunnel = objectOf(status.tunnel);
    const tunnelLabel = () => {
      if (!status.tunnel) return t("notConfigured");
      const state = String(tunnel.state ?? "");
      if (state === "running") return t("tunnelRunning");
      if (state === "starting") return t("tunnelStarting");
      if (state === "stopped") return t("tunnelStopped");
      if (state === "failed") return t("tunnelFailed");
      return state || String(tunnel.id ?? "");
    };
    const identityName = identity === "local" ? t("localOperator") : identity ? `${identity.username} \xB7 ${identity.role === "admin" ? t("roleAdmin") : t("roleUser")}` : "";
    const accountGroup = h(
      "section",
      { className: "dra-group", key: "account" },
      h("h3", { className: "dra-groupTitle" }, t("accountTitle")),
      row("signedInAs", null, h("span", { className: "dra-value" }, identityName)),
      h(
        "div",
        { className: "dra-actions", key: "account-actions" },
        identity === "local" ? null : button("logout", () => void logout(), { outline: true }),
        areaFeedback("account")
      )
    );
    if (identity === void 0) return h("main", { className: "dra-page" }, h("p", { className: "dra-intro" }, t("working")));
    if (!isAdmin) return h(
      "main",
      { className: "dra-page" },
      h(
        "div",
        { className: "dra-headingRow" },
        h("h2", { className: "dra-heading" }, t("title")),
        h("span", { className: "dra-tag", title: `@dsh-community/dsh-remote-access v${pluginVersion}` }, `v${pluginVersion}`)
      ),
      h("p", { className: "dra-intro" }, t("subuserNote")),
      accountGroup
    );
    return h(
      "main",
      { className: "dra-page" },
      h(
        "div",
        { className: "dra-headingRow" },
        h("h2", { className: "dra-heading" }, t("title")),
        h("span", { className: "dra-tag", title: `@dsh-community/dsh-remote-access v${pluginVersion}` }, `v${pluginVersion}`)
      ),
      h("p", { className: "dra-intro" }, t("summary")),
      h("p", { className: "dra-note" }, t("safetyBody")),
      // Status
      h(
        "section",
        { className: "dra-group", key: "status" },
        h("h3", { className: "dra-groupTitle" }, t("overviewTitle")),
        row("gatewayRunning", null, status.running ? tag(t("yes"), "success") : tag(t("no"))),
        row("administratorReady", null, status.administratorConfigured ? tag(t("yes"), "success") : tag(t("no"), "warn")),
        row("listenAddress", null, h("span", { className: "dra-value" }, status.bound?.length ? status.bound.join(" \xB7 ") : t("notRunning"))),
        row("tunnelState", null, h("span", { className: "dra-value" }, tunnelLabel())),
        h("div", { className: "dra-actions", key: "status-actions" }, button("refreshStatus", () => void invoke("status"), { outline: true }), areaFeedback("overview"))
      ),
      // Access configuration
      h(
        "section",
        { className: "dra-group", key: "configuration" },
        h("h3", { className: "dra-groupTitle" }, t("configurationTitle")),
        h("p", { className: "dra-groupDesc" }, t("configurationBody")),
        row("enableGateway", null, switchControl("enabled", "enableGateway")),
        row("modeLocal", modeHint("local", form.local === true), switchControl("local", "modeLocal")),
        row("modeLan", modeHint("lan", form.lan === true), switchControl("lan", "modeLan", button("discoverNetwork", () => void invoke("discoverNetwork"), { small: true, outline: true, key: "discover" }))),
        row("modeTailscale", modeHint("tailscale", form.tailscale === true), switchControl("tailscale", "modeTailscale", button("detectTailscale", () => void invoke("detectTailscale"), { small: true, outline: true, key: "detect" }))),
        row("modeTunnel", null, switchControl("tunnelEnabled", "modeTunnel")),
        areaFeedback("lan"),
        areaFeedback("tailscale"),
        field("listenPort", "gatewayPort", { type: "number" }),
        field("targetHost", "targetHost"),
        field("targetPort", "targetPort", { type: "number" }),
        selectField("targetProtocol", "targetProtocol", [["http", "protocolHttp"], ["https", "protocolHttps"]]),
        field("sessionTtlMinutes", "sessionTtlMinutes", { type: "number" }),
        field("maxRequestBodyBytes", "maxRequestBodyBytes", { type: "number" }),
        field("adminPasswordSecretRef", "adminPasswordSecretRef"),
        textArea("trustedProxyCidrs", "trustedProxyCidrs"),
        form.tunnelEnabled ? field("publicBaseUrl", "publicBaseUrl", { type: "url" }) : null,
        form.tunnelEnabled ? selectField("tunnelProvider", "tunnelProvider", [["none", "providerNone"], ["frp", "providerFrp"], ["custom", "providerCustom"]]) : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" ? field("frpExecutablePath", "frpExecutablePath") : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" ? field("frpServerAddress", "frpServerAddress") : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" ? field("frpServerPort", "frpServerPort", { type: "number" }) : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" ? selectField("frpAuthMethod", "frpAuthMethod", [["token", "authToken"], ["oidc", "authOidc"], ["none", "authNone"]]) : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" ? field("frpTokenSecretRef", "frpTokenSecretRef") : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" ? field("frpToken", "frpToken", { type: "password" }) : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" ? selectField("frpTransport", "frpTransport", [["https", "protocolHttps"], ["http", "protocolHttp"], ["stcp", "transportStcp"]]) : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" && form.frpTransport !== "stcp" ? field("frpCustomDomain", "frpCustomDomain") : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" && form.frpTransport === "stcp" ? field("frpStcpSecretRef", "frpStcpSecretRef") : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" && form.frpTransport === "stcp" ? field("frpStcpSecret", "frpStcpSecret", { type: "password" }) : null,
        form.tunnelEnabled && form.tunnelProvider === "custom" ? field("customCommand", "customCommand") : null,
        form.tunnelEnabled && form.tunnelProvider === "custom" ? textArea("customArgs", "customArgs") : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" ? row("frpTlsEnabled", null, switchControl("frpTlsEnabled", "frpTlsEnabled")) : null,
        form.tunnelEnabled && form.tunnelProvider === "frp" ? row("frpStartWithDsh", null, switchControl("frpStartWithDsh", "frpStartWithDsh")) : null,
        h(
          "div",
          { className: "dra-actions", key: "save-actions" },
          button("saveAndApply", () => void save(), { primary: true }),
          areaFeedback("save")
        )
      ),
      // Administrator password
      h(
        "section",
        { className: "dra-group", key: "password" },
        h("h3", { className: "dra-groupTitle" }, t(status.administratorConfigured ? "changePasswordTitle" : "initializePasswordTitle")),
        h("p", { className: "dra-groupDesc" }, t(status.administratorConfigured ? "changePasswordBody" : "initializePasswordBody")),
        status.administratorConfigured ? h(
          "div",
          { className: "dra-field", key: "current" },
          h("label", { className: "dra-label", htmlFor: "dra-current-password" }, t("currentPassword")),
          passwordInput(currentPassword, setCurrentPassword, "dra-current-password")
        ) : null,
        h(
          "div",
          { className: "dra-field", key: "new" },
          h("label", { className: "dra-label", htmlFor: "dra-new-password" }, t("newPassword")),
          passwordInput(newPassword, setNewPassword, "dra-new-password")
        ),
        h(
          "div",
          { className: "dra-field", key: "confirm" },
          h("label", { className: "dra-label", htmlFor: "dra-confirm-password" }, t("confirmPassword")),
          passwordInput(confirmPassword, setConfirmPassword, "dra-confirm-password")
        ),
        h(
          "div",
          { className: "dra-actions", key: "password-actions" },
          button(status.administratorConfigured ? "changePassword" : "initializePassword", () => void changePassword(), { primary: true }),
          areaFeedback("password")
        )
      ),
      // Connections and sessions
      h(
        "section",
        { className: "dra-group", key: "tunnel" },
        h("h3", { className: "dra-groupTitle" }, t("tunnelTitle")),
        h("p", { className: "dra-groupDesc" }, t("tunnelBody")),
        h(
          "div",
          { className: "dra-actions", key: "tunnel-actions" },
          button("startTunnel", () => void invoke("startTunnel"), { primary: true }),
          button("restartTunnel", () => void invoke("restartTunnel"), { outline: true }),
          button("revokeSessions", () => void invoke("revokeAllSessions"), { disabled: !!busy || !status.running })
        )
      ),
      h(UsersSection, { t, call, React }),
      accountGroup
    );
  }
  var sessionPageSize = 10;
  function UsersSection({ t, call, React }) {
    const h = React.createElement;
    const [users, setUsers] = React.useState([]);
    const [workspaces, setWorkspaces] = React.useState([]);
    const [grants, setGrants] = React.useState([]);
    const [busy, setBusy] = React.useState("");
    const [feedback, setFeedback] = React.useState(void 0);
    const [newUsername, setNewUsername] = React.useState("");
    const [newPassword, setNewPassword] = React.useState("");
    const [newRole, setNewRole] = React.useState("user");
    const [editPasswords, setEditPasswords] = React.useState({});
    const [selectedWorkspace, setSelectedWorkspace] = React.useState("");
    const [selectedUsers, setSelectedUsers] = React.useState({});
    const [selectedSessions, setSelectedSessions] = React.useState({});
    const [sessionPage, setSessionPage] = React.useState(0);
    const [sessionTitles, setSessionTitles] = React.useState({});
    const [wholeProject, setWholeProject] = React.useState(true);
    const load = React.useCallback(async () => {
      try {
        const u = objectOf(await call("listUsers"));
        setUsers(Array.isArray(u.users) ? u.users : []);
      } catch {
      }
      try {
        const g = objectOf(await call("listWorkspaceGrants"));
        setGrants(Array.isArray(g.grants) ? g.grants : []);
      } catch {
        setGrants([]);
      }
      try {
        const listed = objectOf(await call("listWorkspaces"));
        setWorkspaces((Array.isArray(listed.workspaces) ? listed.workspaces : []).map((item) => ({
          workspaceId: text(item.workspaceId),
          title: text(item.title) || text(item.path),
          path: text(item.path),
          sessionIds: Array.isArray(item.sessionIds) ? item.sessionIds : []
        })));
      } catch {
        setWorkspaces([]);
      }
    }, [call]);
    React.useEffect(() => {
      void load();
    }, [load]);
    const run = React.useCallback(async (method, args, messageKey) => {
      setBusy(method);
      setFeedback(void 0);
      try {
        await call(method, args);
        setFeedback({ tone: "success", message: t(messageKey) });
        await load();
      } catch (error) {
        setFeedback({ tone: "error", message: error instanceof Error ? error.message : String(error) });
      } finally {
        setBusy("");
      }
    }, [call, load, t]);
    const setEdit = (id, value) => setEditPasswords((previous) => ({ ...previous, [id]: value }));
    const button = (label, onClick, options = {}) => h("button", {
      type: "button",
      key: options.key ?? label,
      className: `dra-btn${options.primary ? " dra-btnPrimary" : ""}${options.outline ? " dra-btnOutline" : ""}${options.small ? " dra-btnSm" : ""}`,
      disabled: options.disabled ?? !!busy,
      onClick
    }, t(label));
    const field = (id, label, value, onChange, type = "text", placeholder) => h(
      "div",
      { className: "dra-field", key: id },
      h("label", { className: "dra-label", htmlFor: id }, t(label)),
      h("input", { id, className: "dra-input", type, placeholder, value, disabled: !!busy, onChange: (e) => onChange(e.target.value) })
    );
    const selectRaw = (id, label, value, options, onChange) => h(
      "div",
      { className: "dra-field", key: id },
      h("label", { className: "dra-label", htmlFor: id }, t(label)),
      h(
        "select",
        { id, className: "dra-input", value, disabled: !!busy, onChange: (e) => onChange(e.target.value) },
        ...options.map(([optionValue, optionLabel]) => h("option", { value: optionValue, key: optionValue }, optionLabel))
      )
    );
    const checkboxRow = (key, label, checked, onToggle, description) => h(
      "label",
      { className: "dra-row", key, htmlFor: `dra-${key}` },
      h("input", { id: `dra-${key}`, type: "checkbox", checked, disabled: !!busy, onChange: onToggle }),
      h(
        "div",
        { className: "dra-rowText" },
        h("span", { className: "dra-title" }, label),
        description ? h("p", { className: "dra-desc" }, description) : null
      )
    );
    const userRow = (user) => h(
      "div",
      { className: "dra-row", key: user.id },
      h(
        "div",
        { className: "dra-rowText" },
        h("span", { className: "dra-title" }, user.username),
        h("p", { className: "dra-desc" }, `${user.role === "admin" ? t("roleAdmin") : t("roleUser")} \xB7 ${user.enabled ? t("enabledLabel") : t("disabledLabel")}`)
      ),
      h(
        "div",
        { className: "dra-control" },
        h("input", {
          id: `dra-user-password-${user.id}`,
          className: "dra-input dra-inputSm",
          type: "password",
          autoComplete: "new-password",
          placeholder: t("newPassword"),
          value: editPasswords[user.id] ?? "",
          disabled: !!busy,
          onChange: (e) => setEdit(user.id, e.target.value)
        }),
        button("savePassword", () => void run("setUserPassword", { request: { userId: user.id, newPassword: editPasswords[user.id] } }, "passwordChanged"), { small: true, outline: true, disabled: !!busy || !editPasswords[user.id] || editPasswords[user.id].length < 10, key: `pw-${user.id}` }),
        button(user.enabled ? "disableUser" : "enableUser", () => void run("setUserEnabled", { request: { userId: user.id, enabled: !user.enabled } }, "userUpdated"), { small: true, key: `en-${user.id}` }),
        button("deleteUser", () => void run("deleteUser", { request: { userId: user.id } }, "userDeleted"), { small: true, key: "del-" + user.id })
      )
    );
    const current = workspaces.find((workspace) => workspace.workspaceId === selectedWorkspace);
    const assignableUsers = users.filter((user) => user.role !== "admin");
    const pageSessions = current ? current.sessionIds.slice(sessionPage * sessionPageSize, sessionPage * sessionPageSize + sessionPageSize) : [];
    const pageCount = current ? Math.max(1, Math.ceil(current.sessionIds.length / sessionPageSize)) : 1;
    React.useEffect(() => {
      if (wholeProject || pageSessions.length === 0) return;
      let live = true;
      void (async () => {
        try {
          const listed = objectOf(await call("sessionTitles", { request: { sessionIds: pageSessions } }));
          const titles = listed.titles && typeof listed.titles === "object" && !Array.isArray(listed.titles) ? listed.titles : {};
          if (!live) return;
          setSessionTitles((previous) => {
            const next = { ...previous };
            for (const [sessionId, title] of Object.entries(titles)) if (typeof title === "string" && title.length > 0) next[sessionId] = title;
            return next;
          });
        } catch {
        }
      })();
      return () => {
        live = false;
      };
    }, [call, current, sessionPage, wholeProject]);
    const chooseWorkspace = (workspaceId) => {
      setSelectedWorkspace(workspaceId);
      setSessionPage(0);
      const workspace = workspaces.find((item) => item.workspaceId === workspaceId);
      const sessions = {};
      for (const sessionId of workspace?.sessionIds ?? []) sessions[sessionId] = true;
      setSelectedSessions(sessions);
    };
    const grantRow = (grant) => {
      const workspace = workspaces.find((item) => item.workspaceId === grant.workspaceId);
      const total = workspace?.sessionIds.length ?? 0;
      const shared = workspace ? grant.sessionIds.filter((sessionId) => workspace.sessionIds.includes(sessionId)).length : grant.sessionIds.length;
      const scope = grant.wholeProject ? t("wholeProjectCount").replace("{count}", String(total)) : shared > 0 ? t("sessionsSharedOfTotal").replace("{shared}", String(shared)).replace("{total}", String(total)) : t("projectOnly");
      return h(
        "div",
        { className: "dra-row", key: `${grant.workspaceId}:${grant.userId}` },
        h(
          "div",
          { className: "dra-rowText" },
          h("span", { className: "dra-title" }, workspace?.title ?? grant.workspaceId),
          h("p", { className: "dra-desc" }, `${t("assignTo")} ${users.find((user) => user.id === grant.userId)?.username ?? grant.userId} \xB7 ${scope}`)
        ),
        h(
          "div",
          { className: "dra-control" },
          button("revokeAssignment", () => void run("revokeWorkspace", { request: { workspaceId: grant.workspaceId, userId: grant.userId } }, "workspaceRevoked"), { small: true, key: `revoke-${grant.workspaceId}-${grant.userId}` })
        )
      );
    };
    return h(
      "section",
      { className: "dra-group", key: "users" },
      h("h3", { className: "dra-groupTitle" }, t("usersTitle")),
      h("p", { className: "dra-groupDesc" }, t("usersBody")),
      field("dra-new-username", "username", newUsername, setNewUsername, "text", "alice"),
      field("dra-new-user-password", "newPassword", newPassword, setNewPassword, "password"),
      selectRaw("dra-new-user-role", "role", newRole, [["user", t("roleUser")], ["admin", t("roleAdmin")]], setNewRole),
      h(
        "div",
        { className: "dra-actions", key: "create-user" },
        button("createUser", () => void (async () => {
          await run("createUser", { request: { username: newUsername.trim(), password: newPassword, role: newRole } }, "userCreated");
          setNewUsername("");
          setNewPassword("");
        })(), { primary: true, disabled: !!busy || !newUsername.trim() || newPassword.length < 10 }),
        feedback ? h("p", { className: "dra-status", "data-tone": feedback.tone, role: feedback.tone === "error" ? "alert" : "status" }, feedback.message) : null
      ),
      h("div", { className: "dra-row", key: "user-list-title" }, h("div", { className: "dra-rowText" }, h("span", { className: "dra-title" }, t("userListTitle")))),
      ...users.length ? users.map(userRow) : [h("p", { className: "dra-empty", key: "no-users" }, t("userListEmpty"))],
      // Project assignment: a session is never shared on its own, it always
      // travels with its project; all sessions start checked and can be unchecked.
      h("div", { className: "dra-row", key: "grants-title" }, h("div", { className: "dra-rowText" }, h("span", { className: "dra-title" }, t("workspaceAssignmentTitle")))),
      h("p", { className: "dra-groupDesc", key: "grants-desc" }, t("workspaceAssignmentBody")),
      workspaces.length ? selectRaw("dra-grant-workspace", "project", selectedWorkspace, [["", ""], ...workspaces.map((workspace) => [workspace.workspaceId, `${workspace.title} \xB7 ${workspace.path}`])], chooseWorkspace) : h("p", { className: "dra-empty", key: "no-workspaces" }, t("noWorkspaces")),
      current ? h("div", { className: "dra-row", key: "grant-users-title" }, h("div", { className: "dra-rowText" }, h("span", { className: "dra-title" }, t("assignTo")))) : null,
      ...current ? assignableUsers.map((user) => checkboxRow(`grant-user-${user.id}`, user.username, selectedUsers[user.id] === true, () => setSelectedUsers((previous) => ({ ...previous, [user.id]: !previous[user.id] })))) : [],
      current && assignableUsers.length === 0 ? h("p", { className: "dra-empty", key: "no-assignable" }, t("adminAlwaysVisible")) : null,
      // Whole project by default: it covers sessions created later too. Uncheck it to
      // pick the current sessions one by one (all checked, exceptions unchecked).
      current ? checkboxRow("grant-whole-project", t("assignWholeProject"), wholeProject, () => setWholeProject((value) => !value), t("assignWholeProjectHint")) : null,
      current && !wholeProject && current.sessionIds.length ? h("div", { className: "dra-row", key: "grant-sessions-title" }, h("div", { className: "dra-rowText" }, h("span", { className: "dra-title" }, t("sessionsToShare")))) : null,
      ...wholeProject ? [] : pageSessions.map((sessionId) => checkboxRow(`grant-session-${sessionId}`, sessionTitles[sessionId] ?? sessionId, selectedSessions[sessionId] !== false, () => setSelectedSessions((previous) => ({ ...previous, [sessionId]: previous[sessionId] === false })))),
      current && !wholeProject && pageCount > 1 ? h(
        "div",
        { className: "dra-actions", key: "grant-session-pager" },
        button("pagePrev", () => setSessionPage((page) => Math.max(0, page - 1)), { small: true, outline: true, disabled: !!busy || sessionPage === 0, key: "page-prev" }),
        h("span", { className: "dra-desc", key: "page-indicator" }, t("pageOf").replace("{page}", String(sessionPage + 1)).replace("{pages}", String(pageCount))),
        button("pageNext", () => setSessionPage((page) => Math.min(pageCount - 1, page + 1)), { small: true, outline: true, disabled: !!busy || sessionPage >= pageCount - 1, key: "page-next" })
      ) : null,
      current ? h(
        "div",
        { className: "dra-actions", key: "assign" },
        button("assignWorkspace", () => {
          const userIds = assignableUsers.filter((user) => selectedUsers[user.id] === true).map((user) => user.id);
          const sessionIds = wholeProject ? [] : current.sessionIds.filter((sessionId) => selectedSessions[sessionId] !== false);
          void run("assignWorkspace", { request: { workspaceId: current.workspaceId, userIds, sessionIds, wholeProject } }, "workspaceAssigned");
        }, { primary: true, disabled: !!busy || assignableUsers.every((user) => selectedUsers[user.id] !== true) })
      ) : null,
      ...grants.length ? grants.map(grantRow) : [h("p", { className: "dra-empty", key: "no-grants" }, t("noGrants"))]
    );
  }
  async function callRemoteHost(ctx, method, args = {}) {
    return callDshHost(ctx, `${remoteNamespace}/${method}`, args);
  }
  async function callDshHost(ctx, endpoint, args = {}) {
    const result = await ctx.connection.rpc.call("/api", endpoint, { args });
    if (result.ok) return result.value;
    throw new Error(result.error?.message ?? `Remote call ${endpoint} failed.`);
  }
  function insertStyles() {
    if (typeof document === "undefined" || !document.head) return;
    const existing = document.head.querySelector("style[data-dsh-remote-access-styles]");
    if (existing) return;
    const style = document.createElement("style");
    style.dataset.dshRemoteAccessStyles = "";
    style.textContent = css;
    document.head.append(style);
    return () => style.remove();
  }
  function createClientModule(React) {
    return { inject: ["slots", "locale", "connection"], apply(ctx) {
      ctx.effect(() => insertStyles());
      ctx.effect(() => ctx.locale.register(localeNamespace, dictionaries));
      const t = ctx.locale.bind(localeNamespace);
      const call = (method, args) => callRemoteHost(ctx, method, args ?? {});
      ctx.effect(() => ctx.slots.inject("settings.section", () => ctx.slots.register({ name: "settings.section", id: sectionId, order: 80, label: () => t("title"), inject: () => ({ t, call, React }) }, SettingsSection)));
    } };
  }

  // src/client-entry.ts
  window.__ModuleLoader__?.load({
    id: "@dsh-community/dsh-remote-access",
    factory(require2) {
      return createClientModule(require2("react"));
    }
  });
})();
