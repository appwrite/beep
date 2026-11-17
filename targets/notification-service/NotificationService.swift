import UserNotifications

/// Adds the urgency icon to an alert push as an attachment, which iOS shows as a thumbnail beside the text, and puts the
/// push in its status's category: the app registers each category's buttons (Acknowledge, Snooze and Mute while it
/// fires, Mute once it resolves), and the notification content extension draws the expanded view for both.
/// Anything else that goes wrong delivers the push as it arrived.
class NotificationService: UNNotificationServiceExtension {
  private var contentHandler: ((UNNotificationContent) -> Void)?
  private var original: UNNotificationContent?

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    self.contentHandler = contentHandler
    original = request.content

    guard let data = request.content.userInfo["data"] as? [String: Any],
      data["type"] as? String == "alert",
      let content = request.content.mutableCopy() as? UNMutableNotificationContent
    else {
      contentHandler(request.content)
      return
    }
    // The buttons don't depend on the icon, so a push whose icon can't be attached still gets them.
    if let attachment = attachment(for: level(of: data)) {
      content.attachments = [attachment]
    }
    content.categoryIdentifier = data["status"] as? String == "resolved" ? "alert_resolved" : "alert_firing"
    contentHandler(content)
  }

  override func serviceExtensionTimeWillExpire() {
    if let contentHandler, let original {
      contentHandler(original)
    }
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
