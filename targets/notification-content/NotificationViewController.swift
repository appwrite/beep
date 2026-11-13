import UIKit
import UserNotifications
import UserNotificationsUI

/// The expanded view of an alert push: the urgency icon the service extension attached, small beside the title and body.
/// Without it, iOS stretches an attached image across the whole card.
class NotificationViewController: UIViewController, UNNotificationContentExtension {
  private let icon = UIImageView()
  private let titleLabel = UILabel()
  private let bodyLabel = UILabel()

  override func viewDidLoad() {
    super.viewDidLoad()

    icon.contentMode = .scaleAspectFill
    icon.layer.cornerRadius = 20
    icon.layer.cornerCurve = .continuous
    icon.clipsToBounds = true
    icon.translatesAutoresizingMaskIntoConstraints = false

    titleLabel.font = .preferredFont(forTextStyle: .headline)
    bodyLabel.font = .preferredFont(forTextStyle: .body)
    for label in [titleLabel, bodyLabel] {
      label.numberOfLines = 0
      label.adjustsFontForContentSizeCategory = true
    }

    let text = UIStackView(arrangedSubviews: [titleLabel, bodyLabel])
    text.axis = .vertical
    text.spacing = 2

    let row = UIStackView(arrangedSubviews: [icon, text])
    row.alignment = .top
    row.spacing = 12
    row.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(row)

    NSLayoutConstraint.activate([
      icon.widthAnchor.constraint(equalToConstant: 40),
      icon.heightAnchor.constraint(equalToConstant: 40),
      row.topAnchor.constraint(equalTo: view.topAnchor, constant: 14),
      row.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
      row.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
      row.bottomAnchor.constraint(equalTo: view.bottomAnchor, constant: -14),
    ])
  }

  func didReceive(_ notification: UNNotification) {
    let content = notification.request.content
    titleLabel.text = content.title
    bodyLabel.text = content.body
    icon.image = content.attachments.first.flatMap(image(of:))
    icon.isHidden = icon.image == nil

    let width = view.bounds.width
    preferredContentSize = view.systemLayoutSizeFitting(
      CGSize(width: width, height: UIView.layoutFittingCompressedSize.height),
      withHorizontalFittingPriority: .required,
      verticalFittingPriority: .fittingSizeLevel
    )
  }

  /// Attachments live in the system's store, readable only inside a security-scoped access.
  private func image(of attachment: UNNotificationAttachment) -> UIImage? {
    guard attachment.url.startAccessingSecurityScopedResource() else {
      return nil
    }
    defer { attachment.url.stopAccessingSecurityScopedResource() }
    return UIImage(contentsOfFile: attachment.url.path)
  }
}
