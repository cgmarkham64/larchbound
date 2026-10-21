<#import "larchbound.ftl" as lb>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex, nofollow">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Create Account — LarchBound</title>
  <link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/favicon.svg">
  <link rel="stylesheet" href="${url.resourcesPath}/css/larchbound.css">
</head>
<body>
<div class="auth-shell">

  <@lb.header />

  <main class="auth-main">
    <form class="auth-form" action="${url.registrationAction}" method="post">

      <h1>Create account</h1>

      <#if message?has_content>
        <div class="auth-alert ${message.type}">${message.summary}</div>
      </#if>

      <div class="field-row">
        <div class="field">
          <label for="firstName">First Name</label>
          <input id="firstName" name="firstName" type="text"
                 value="${(register.firstName!'')}"
                 autocomplete="given-name"
                 autofocus>
          <#if messagesPerField?? && messagesPerField.existsError('firstName')>
            <span class="field-error">${messagesPerField.get('firstName')}</span>
          </#if>
        </div>
        <div class="field">
          <label for="lastName">Last Name</label>
          <input id="lastName" name="lastName" type="text"
                 value="${(register.lastName!'')}"
                 autocomplete="family-name">
          <#if messagesPerField?? && messagesPerField.existsError('lastName')>
            <span class="field-error">${messagesPerField.get('lastName')}</span>
          </#if>
        </div>
      </div>

      <div class="field">
        <label for="email">Email</label>
        <input id="email" name="email" type="email"
               value="${(register.email!'')}"
               autocomplete="email">
        <#if messagesPerField?? && messagesPerField.existsError('email')>
          <span class="field-error">${messagesPerField.get('email')}</span>
        </#if>
      </div>

      <#if !realm.registrationEmailAsUsername>
        <div class="field">
          <label for="username">Username</label>
          <input id="username" name="username" type="text"
                 value="${(register.username!'')}"
                 autocomplete="username">
          <#if messagesPerField?? && messagesPerField.existsError('username')>
            <span class="field-error">${messagesPerField.get('username')}</span>
          </#if>
        </div>
      </#if>

      <#if passwordRequired??>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" autocomplete="new-password">
          <#if messagesPerField?? && messagesPerField.existsError('password')>
            <span class="field-error">${messagesPerField.get('password')}</span>
          </#if>
        </div>
        <div class="field">
          <label for="password-confirm">Confirm Password</label>
          <input id="password-confirm" name="password-confirm" type="password" autocomplete="new-password">
          <#if messagesPerField?? && messagesPerField.existsError('password-confirm')>
            <span class="field-error">${messagesPerField.get('password-confirm')}</span>
          </#if>
        </div>
      </#if>

      <button type="submit">Create Account</button>

      <div class="links">
        Already have an account? <a href="${url.loginUrl}">Sign in</a>
      </div>

    </form>
  </main>

  <@lb.footer />

</div>
</body>
</html>