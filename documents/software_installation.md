# Software Installation Guide

**IT Department | Version 2.0 | Last Updated: March 2025**

## 1. Overview

This document describes how to request, approve, and install software on company-managed devices. All software must go through the IT approval process to ensure license compliance and security.

## 2. Approved Software Catalog

Browse available pre-approved software at: **https://software.company.com**

Pre-approved software can be installed immediately using the Self-Service Portal. No IT ticket required.

### Common Pre-Approved Applications
| Software | Category | License |
|---|---|---|
| Microsoft 365 | Productivity | Company-wide |
| Slack | Communication | Company-wide |
| Zoom | Video Conferencing | Company-wide |
| VS Code | Development | Company-wide |
| 7-Zip | Utility | Company-wide |
| Adobe Acrobat Reader | PDF | Company-wide |
| Notepad++ | Text Editor | Company-wide |
| Git | Development | Company-wide |

## 3. Self-Service Installation (Pre-Approved Software)

1. Open **Company Portal** (search in Start Menu or go to: `\\itdeploy\portal`)
2. Browse or search for the application.
3. Click **Install**.
4. Wait for the installation to complete (progress shown in taskbar).
5. A notification will confirm successful installation.

## 4. New Software Request (Non-Catalog Software)

If you need software not in the catalog:

1. Submit a request at **helpdesk.company.com** → Category: Software → New Software Request
2. Provide:
   - Software name and version
   - Business justification
   - Vendor website / download link
   - Estimated number of users
3. IT will evaluate: security scan, license cost, compatibility.
4. Approval timeline: **3–5 business days**.
5. If approved, IT will push the software via SCCM/Intune, or provide an installer.

## 5. Installation Rules

- **Do not install software from personal USB drives or unauthorized websites.**
- **All downloads must come from the IT-approved portal or official vendor sites.**
- Violation of this policy may result in disciplinary action per the Acceptable Use Policy.

## 6. Administrator Rights

Standard employees do **not** have local admin rights. If an installation requires admin privileges:
1. Contact IT helpdesk: helpdesk@company.com or extension 5000.
2. An IT technician will remotely connect and complete the installation.

## 7. macOS Devices

For macOS users:
- Use **Jamf Self Service** (available in Applications folder) for pre-approved software.
- New software requests follow the same process as Windows (section 4).

## 8. Troubleshooting Installation Failures

**Error: "You don't have permission to install"**
→ You need IT to elevate permissions. Contact helpdesk.

**Error: "Installation package is corrupted"**
→ Re-download from the official portal. Do not use cached/old installers.

**Error: "Incompatible with your OS"**
→ Submit a ticket with your OS version. IT will find a compatible version.

**Company Portal not loading**
→ Ensure you are on the corporate network or VPN. Restart the Company Portal application.

## 9. License Management

Each software license is tracked in the IT Asset Management system. Unused licenses are reclaimed after 90 days of inactivity. If you need to transfer a license, contact helpdesk@company.com.
