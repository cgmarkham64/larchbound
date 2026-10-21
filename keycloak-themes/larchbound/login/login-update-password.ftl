<#import "larchbound.ftl" as lb>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex, nofollow">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Set New Password — LarchBound</title>
  <link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/favicon.svg">
  <link rel="stylesheet" href="${url.resourcesPath}/css/larchbound.css">
</head>
<body>
<div class="auth-shell">

  <@lb.header />

  <main class="auth-main">
    <form class="auth-form" action="${url.loginAction}" method="post">

      <h1>Set new password</h1>
      <#if auth?? && auth.showUsername && auth.attemptedUsername?has_content>
        <p class="subtitle">${auth.attemptedUsername}</p>
        <input type="text" name="username" value="${auth.attemptedUsername}"
               autocomplete="username" style="display:none">
      </#if>

      <#if message?has_content>
        <div class="auth-alert ${message.type}">${message.summary}</div>
      </#if>

      <div class="field">
        <label for="password-new">New Password</label>
        <input id="password-new" name="password-new" type="password"
               autocomplete="new-password" autofocus>
        <#if messagesPerField?? && messagesPerField.existsError('password-new')>
          <span class="field-error">${messagesPerField.get('password-new')}</span>
        </#if>
      </div>

      <div class="field">
        <label for="password-confirm">Confirm New Password</label>
        <input id="password-confirm" name="password-confirm" type="password"
               autocomplete="new-password">
        <#if messagesPerField?? && messagesPerField.existsError('password-confirm')>
          <span class="field-error">${messagesPerField.get('password-confirm')}</span>
        </#if>
      </div>

      <button type="submit">Set Password</button>

    </form>
  </main>

  <@lb.footer />

</div>
</body>
</html>