import UserNotifications

/// Adds the urgency icon to an alert push as an attachment, which iOS shows as a thumbnail beside the text, and puts the
/// push in the category for its status and level: the app registers each category's buttons, and the notification
/// content extension draws the expanded view for all of them.
/// Anything else that goes wrong delivers the push as it arrived. Every push is also counted as received.
class NotificationService: UNNotificationServiceExtension {
  private var contentHandler: ((UNNotificationContent) -> Void)?
  private let lock = NSLock()
  private var latest: UNNotificationContent?
  private let receipt = DispatchGroup()

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    lock.lock()
    self.contentHandler = contentHandler
    latest = request.content
    lock.unlock()
    countReceipt(request.content.userInfo["data"] as? [String: Any] ?? [:])
    guard let data = request.content.userInfo["data"] as? [String: Any],
      let content = request.content.mutableCopy() as? UNMutableNotificationContent
    else {
      deliver(request.content)
      return
    }
    if data["type"] as? String == "changelog",
      let image = data["image"] as? String, let url = URL(string: image),
      url.scheme == "https", url.host == "appwrite.io", url.path == "/og/cover.jpg"
    {
      attachPreview(url, to: content)
      return
    }
    guard data["type"] as? String == "alert" else {
      deliver(request.content)
      return
    }
    // The buttons don't depend on the icon, so a push whose icon can't be attached still gets them.
    if let attachment = attachment(for: level(of: data)) {
      content.attachments = [attachment]
    }
    content.categoryIdentifier = category(of: data)
    deliver(content)
  }

  override func serviceExtensionTimeWillExpire() {
    finish()
  }

  private func attachPreview(_ url: URL, to content: UNMutableNotificationContent) {
    let request = URLRequest(url: url, timeoutInterval: 8)
    URLSession.shared.downloadTask(with: request) { file, response, _ in
      defer { self.deliver(content) }
      guard let file, let response = response as? HTTPURLResponse,
        response.statusCode == 200,
        let size = try? file.resourceValues(forKeys: [.fileSizeKey]).fileSize,
        size <= 5 * 1024 * 1024
      else { return }
      let copy = FileManager.default.temporaryDirectory
        .appendingPathComponent(UUID().uuidString)
        .appendingPathExtension(url.pathExtension)
      do {
        try FileManager.default.moveItem(at: file, to: copy)
        // A wide cover cropped into the banner's small square only shows a slice of its lettering, so the banner
        // stays text and the cover appears full width once the notification is expanded.
        content.attachments = [
          try UNNotificationAttachment(
            identifier: "cover", url: copy,
            options: [UNNotificationAttachmentOptionsThumbnailHiddenKey: true])
        ]
      } catch {
        try? FileManager.default.removeItem(at: copy)
      }
    }.resume()
  }

  /// Sends `push_received` to Beep's analytics. The app leaves the file saying where to send it in the app group only
  /// while the person shares usage.
  private func countReceipt(_ data: [String: Any]) {
    guard
      let directory = FileManager.default.containerURL(
        forSecurityApplicationGroupIdentifier: "group.io.appwrite.beep"),
      let file = try? Data(contentsOf: directory.appendingPathComponent("analytics.json")),
      let config = try? JSONSerialization.jsonObject(with: file) as? [String: Any],
      let url = (config["url"] as? String).flatMap(URL.init(string:)),
      let headers = config["headers"] as? [String: String],
      let base = config["base"] as? String
    else { return }
    var props = ["appVersion", config["appVersion"] as? String ?? ""]
    for key in ["status", "messageId"] {
      if let value = data[key] as? String, !value.isEmpty { props += [key, value] }
    }
    let path =
      switch data["type"] as? String {
      case "alert": "/alerts/:id"
      case "changelog": "/updates/:slug"
      default: "/"
      }
    var request = URLRequest(url: url, timeoutInterval: 5)
    request.httpMethod = "POST"
    for (name, value) in headers { request.setValue(value, forHTTPHeaderField: name) }
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try? JSONSerialization.data(withJSONObject: [
      "name": "push_received", "url": base + path, "interactive": false, "props": props,
    ])
    receipt.enter()
    URLSession.shared.dataTask(with: request) { _, _, _ in self.receipt.leave() }.resume()
  }

  /// The extension can exit as soon as the content handler runs, cancelling a receipt still in flight, so the push
  /// waits for it, but never more than a second.
  private func deliver(_ content: UNNotificationContent) {
    lock.lock()
    latest = content
    lock.unlock()
    receipt.notify(queue: .global()) { self.finish() }
    DispatchQueue.global().asyncAfter(deadline: .now() + 1) { self.finish() }
  }

  // The receipt, the one-second limit and the extension deadline can all finish concurrently.
  private func finish() {
    lock.lock()
    let handler = contentHandler
    let result = latest
    contentHandler = nil
    latest = nil
    lock.unlock()
    if let handler, let result { handler(result) }
  }

  /// Mute once it resolves; Acknowledge and Open alert while a critical alert fires, since it rings through silent mode
  /// and a lock-screen snooze or mute would quiet the incident; Acknowledge, Snooze and Mute while any other fires.
  private func category(of data: [String: Any]) -> String {
    if data["status"] as? String == "resolved" {
      return "alert_resolved"
    }
    return data["severity"] as? String == "critical" ? "alert_critical" : "alert_firing"
  }

  /// Resolved alerts get the check; firing ones their severity, with the console's default for a missing or unknown one.
  private func level(of data: [String: Any]) -> String {
    if data["status"] as? String == "resolved" {
      return "resolved"
    }
    let severity = data["severity"] as? String ?? ""
    return ["info", "warning", "error", "critical"].contains(severity) ? severity : "warning"
  }

  /// iOS moves an attachment's file into its own store, so it gets a copy rather than the bundled icon.
  private func attachment(for level: String) -> UNNotificationAttachment? {
    guard let icon = Bundle.main.url(forResource: level, withExtension: "png") else {
      return nil
    }
    let copy = FileManager.default.temporaryDirectory
      .appendingPathComponent(UUID().uuidString)
      .appendingPathExtension("png")
    do {
      try FileManager.default.copyItem(at: icon, to: copy)
      return try UNNotificationAttachment(identifier: level, url: copy)
    } catch {
      return nil
    }
  }
}
