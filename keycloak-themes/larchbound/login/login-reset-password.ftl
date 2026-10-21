<#import "larchbound.ftl" as lb>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex, nofollow">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Reset Password — LarchBound</title>
  <link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/favicon.svg">
  <link rel="stylesheet" href="${url.resourcesPath}/css/larchbound.css">
</head>
<body>
<div class="auth-shell">

  <@lb.header />

  <main class="auth-main">
    <form class="auth-form" action="${url.loginAction}" method="post">

      <h1>Reset password</h1>
      <p class="subtitle">Enter your email and we'll send a reset link.</p>

      <#if message?has_content>
        <div class="auth-alert ${message.type}">${message.summary}</div>
      </#if>

      <div class="field">
        <label for="username">
          <#if realm.loginWithEmailAllowed && !realm.registrationEmailAsUsername>Email or Username
          <#elseif realm.loginWithEmailAllowed>Email
          <#else>Username
          </#if>
        </label>
        <input id="username" name="username" type="text"
               value="${(auth??)?then((auth.attemptedUsername!''), '')}"
               autocomplete="username"
               autofocus>
      </div>

      <button type="submit">Send Reset Link</button>

      <div class="links">
        <a href="${url.loginUrl}">Back to sign in</a>
      </div>

    </form>
  </main>

  <@lb.footer />

</div>
</body>
</html>