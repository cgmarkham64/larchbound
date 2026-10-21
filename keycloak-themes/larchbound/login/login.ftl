<#import "larchbound.ftl" as lb>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex, nofollow">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sign In — LarchBound</title>
  <link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/favicon.svg">
  <link rel="stylesheet" href="${url.resourcesPath}/css/larchbound.css">
</head>
<body>
<div class="auth-shell">

  <@lb.header />

  <main class="auth-main">
    <form class="auth-form" action="${url.loginAction}" method="post">

      <h1>Sign in</h1>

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
               value="${(login.username!'')}"
               autocomplete="username"
               autofocus>
      </div>

      <div class="field">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password">
      </div>

      <input type="hidden" id="id-hidden-input" name="credentialId"
             <#if auth?? && auth.selectedCredential?has_content>value="${auth.selectedCredential}"</#if>>

      <button type="submit">Sign In</button>

      <#if realm.resetPasswordAllowed || realm.registrationAllowed>
        <div class="links">
          <#if realm.resetPasswordAllowed>
            <a href="${url.loginResetCredentialsUrl}">Forgot password?</a>
          </#if>
          <#if realm.resetPasswordAllowed && realm.registrationAllowed>
            <span class="sep">·</span>
          </#if>
          <#if realm.registrationAllowed>
            <a href="${url.registrationUrl}">Create account</a>
          </#if>
        </div>
      </#if>

    </form>
  </main>

  <@lb.footer />

</div>
</body>
</html>