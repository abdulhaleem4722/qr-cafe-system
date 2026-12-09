$global:b = "http://localhost:5000"

function global:Hit($method, $url, $headers = @{}, $body = $null) {
  try {
    if ($body) { Invoke-RestMethod -Method $method -Uri $url -Headers $headers -ContentType "application/json" -Body ($body | ConvertTo-Json -Depth 5) | Out-Null }
    else { Invoke-RestMethod -Method $method -Uri $url -Headers $headers | Out-Null }
    return 200
  } catch { return $_.Exception.Response.StatusCode.value__ }
}

function global:LoginS($slug, $email, $pass) {
  (Invoke-RestMethod -Method Post -Uri "$($global:b)/api/auth/login" -ContentType "application/json" -Body (@{ slug=$slug; email=$email; password=$pass } | ConvertTo-Json)).token
}

# Chai Adda ke admin aur kitchen ke tokens ek saath
function global:Use-Chai {
  $global:adm = @{ Authorization = "Bearer $(LoginS 'chai-adda' 'admin@chaiadda.pk' 'demo1234')" }
  $global:kit = @{ Authorization = "Bearer $(LoginS 'chai-adda' 'kitchen@chaiadda.pk' 'demo1234')" }
  "Tayyar: `$adm aur `$kit"
}