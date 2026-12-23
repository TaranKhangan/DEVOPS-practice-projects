# Centralized Logging Lab on RHEL 10 (AWS EC2)

A practical Linux administration lab that demonstrates how multiple RHEL
10 machines can forward syslog messages to one central log server using
**rsyslog over TCP**.

> **Lab status:** Implemented as a three-instance AWS EC2 lab. Replace
> the example IP placeholders in this document with the actual private
> IP addresses used in your environment before publishing screenshots or
> configuration snippets.

------------------------------------------------------------------------

## 1. Project Overview

In a typical environment, every Linux server keeps its own logs. An
administrator may need to connect to several machines individually to
investigate an application error, service failure, authentication issue,
or other incident.

This becomes difficult as the number of servers grows.

**Centralized logging** solves this operational problem by forwarding
log messages from multiple machines to a central logging server.
Administrators can then inspect logs from one location instead of
logging in to every client machine separately.

In this lab:

-   Two RHEL 10 EC2 instances act as **log clients**.
-   One RHEL 10 EC2 instance acts as the **central log server**.
-   Clients forward syslog messages to the server using **TCP port
    514**.
-   The server uses an rsyslog template to store messages in separate
    directories based on the sender's IP address.

### What this lab demonstrates

-   Basic AWS VPC and private-IP communication.
-   AWS Security Group rules for controlled network access.
-   The roles of `systemd-journald` and `rsyslog`.
-   Receiving syslog messages over TCP.
-   Forwarding logs from client machines.
-   Rsyslog templates, filters, actions, and dynamic file paths.
-   Validating configuration and troubleshooting service/network issues.

------------------------------------------------------------------------

## 2. Lab Architecture

``` text
                 AWS VPC
       (All three EC2 instances)

   +-------------------+       TCP 514       +----------------------+
   | Client 1          | ------------------> |                      |
   | RHEL 10           |                     | Central Log Server   |
   | Private IP:       |                     | RHEL 10              |
   | CLIENT_1_PRIVATE  |                     | Private IP:          |
   |                   |                     | SERVER_PRIVATE_IP    |
   +-------------------+                     |                      |
                                             | /var/log/remote/     |
   +-------------------+       TCP 514       |                      |
   | Client 2          | ------------------> |  CLIENT_1_PRIVATE/   |
   | RHEL 10           |                     |    messages.log      |
   | Private IP:       |                     |  CLIENT_2_PRIVATE/   |
   | CLIENT_2_PRIVATE  |                     |    messages.log      |
   +-------------------+                     +----------------------+
```

### Machine roles

  Machine             Operating system   Role
  ------------------- ------------------ ---------------------------------
  `main-log-server`   RHEL 10            Receives and stores remote logs
  `client-1`          RHEL 10            Generates and forwards logs
  `client-2`          RHEL 10            Generates and forwards logs

All three instances were placed in the same AWS VPC and communicated
using their **private IP addresses**.

### Why private IP addresses?

The clients and log server communicate internally within the VPC. Using
private IPs avoids exposing syslog traffic through public IP addresses.

The VPC CIDR defines the address range for the virtual network. Each
subnet has its own CIDR range, and EC2 instances receive private
addresses from their subnet.

Example only:

``` text
VPC CIDR:       10.0.0.0/16
Log Server:     10.0.1.10
Client 1:       10.0.1.11
Client 2:       10.0.1.12
```

Use the actual VPC CIDR and private IPs from your AWS environment. The
example values above are not the lab's confirmed addresses.

------------------------------------------------------------------------

## 3. Prerequisites

-   Three RHEL 10 EC2 instances.
-   SSH access to all three instances.
-   All instances connected to the same VPC, with suitable routing
    between their subnets.
-   `rsyslog` installed and running on the instances.
-   Permission to edit system configuration files using `sudo` or root
    access.
-   AWS Security Group rules that allow the required traffic.

### Check the operating system and rsyslog

Run on each instance:

``` bash
cat /etc/redhat-release
rpm -q rsyslog
sudo systemctl status rsyslog
```

If rsyslog is not installed, install it:

``` bash
sudo dnf install rsyslog -y
sudo systemctl enable --now rsyslog
```

If it is already installed and running, there is no need to reinstall
it.

------------------------------------------------------------------------

## 4. Network and Security Configuration

### AWS Security Groups

A Security Group is an AWS-level virtual firewall associated with an EC2
network interface. It controls which network traffic is allowed to reach
or leave the instance.

For this lab, the important inbound rules are:

  ------------------------------------------------------------------------
  Instance         Protocol                          Port Source
  ---------------- ---------------- --------------------- ----------------
  Log server       TCP                                 22 Your trusted
                                                          management IP

  Log server       TCP                                514 Client
                                                          instances'
                                                          Security Group
                                                          or trusted VPC
                                                          CIDR

  Clients          TCP                                 22 Your trusted
                                                          management IP
  ------------------------------------------------------------------------

Port 80 is not required for syslog forwarding. Keep it only if another
part of your lab needs HTTP.

**Security recommendation:** Do not expose TCP 514 to `0.0.0.0/0`.
Restrict it to the client Security Group or the narrowest appropriate
private network range.

A single Security Group can be used for a simple lab, but separate
client and server Security Groups provide clearer access control.

### Security Group vs. firewalld

These are two different firewall layers:

  -----------------------------------------------------------------------
  AWS Security Group                  Linux `firewalld`
  ----------------------------------- -----------------------------------
  Operates at the AWS                 Operates inside the Linux operating
  network-interface level             system

  Configured through AWS              Configured using Linux tools such
                                      as `firewall-cmd`

  Controls traffic reaching/leaving   Manages host firewall rules
  the EC2 network interface           
  -----------------------------------------------------------------------

During this lab, the following command was checked:

``` bash
rpm -q firewalld
```

The result indicated that `firewalld` was not installed. Therefore,
`firewall-cmd` was unavailable:

``` text
bash: firewall-cmd: command not found
package firewalld is not installed
```

There was no need to install it solely for this lab. Network access was
controlled through the AWS Security Group.

If `firewalld` is installed and active in another environment, its rules
must also allow the required traffic. AWS Security Groups do not
automatically configure the operating system firewall.

------------------------------------------------------------------------

## 5. Concepts Used

### 5.1 systemd

`systemd` is the system and service manager used by RHEL. It starts and
manages services.

Examples:

``` bash
sudo systemctl start rsyslog
sudo systemctl restart rsyslog
sudo systemctl status rsyslog
sudo systemctl enable rsyslog
```

### 5.2 systemd-journald

`systemd-journald` collects and manages log messages from the kernel,
system services, and applications that send messages to the system
journal.

Use `journalctl` to read the journal:

``` bash
# View journal entries
sudo journalctl

# View SSH service logs
sudo journalctl -u sshd

# View HTTPD service logs
sudo journalctl -u httpd

# View the latest 20 entries
sudo journalctl -n 20

# Follow new journal entries
sudo journalctl -f

# View entries from today
sudo journalctl --since today
```

The journal is commonly stored in a binary format, so it is normally
read using `journalctl` rather than `cat`.

### 5.3 rsyslog

`rsyslog` is a logging daemon that can receive, filter, process, store,
and forward syslog messages.

It can write messages to text files and forward messages to remote
logging servers.

Check its package and service:

``` bash
rpm -q rsyslog
sudo systemctl status rsyslog
```

### 5.4 journald vs. rsyslog

  -----------------------------------------------------------------------
  systemd-journald                    rsyslog
  ----------------------------------- -----------------------------------
  Collects system journal events      Processes and routes log messages

  Read using `journalctl`             Commonly read using text-file tools
                                      such as `less` and `tail`

  Stores journal data                 Can write text log files

  Part of the systemd logging stack   Can forward logs to remote servers
  -----------------------------------------------------------------------

They can work together, but they are not the same service. Whether
journal messages are passed to rsyslog depends on the rsyslog input and
system configuration. Rsyslog can also receive messages from other
sources.

**Important:** `journalctl` output and `/var/log/messages` are not
guaranteed to contain identical entries. They are different logging
paths and storage destinations.

### 5.5 Syslog and port 514

Syslog is a standard mechanism for sending and receiving log messages.

Port **514** is the standard syslog port commonly used with UDP or TCP:

-   UDP syslog commonly uses port 514.
-   TCP syslog commonly uses port 514.
-   Syslog over TLS commonly uses TCP port 6514.

This lab uses TCP 514.

TCP provides connection management, ordered delivery, and retransmission
of lost TCP segments. It does not, by itself, guarantee that every
message has been written successfully to the destination's disk.

### 5.6 Rsyslog modules used

  Module     Purpose
  ---------- -----------------------------------------------------
  `imtcp`    Input module that receives syslog messages over TCP
  `omfile`   Output module that writes messages to files

### 5.7 Other Rsyslog terms

  Term            Purpose
  --------------- ------------------------------------------------------
  Facility        Category/source of a log message
  Priority        Severity of a log message
  Template        Defines a message format or dynamic output path
  `dynaFile`      Uses a dynamically generated output filename
  `FROMHOST-IP`   Rsyslog property containing the sender's source IP
  `createDirs`    Allows rsyslog to create missing output directories
  `stop`          Stops further processing of a message by later rules

------------------------------------------------------------------------

## 6. Server Configuration

The central server must listen for incoming TCP syslog messages and
write them to separate files.

### Step 1: Enable TCP input

Edit the main rsyslog configuration:

``` bash
sudo vi /etc/rsyslog.conf
```

Ensure these lines are active (not commented out):

``` bash
module(load="imtcp")
input(type="imtcp" port="514")
```

Explanation:

``` text
module(load="imtcp")
```

Loads the rsyslog TCP input module.

``` text
input(type="imtcp" port="514")
```

Tells rsyslog to listen for incoming TCP syslog messages on port 514.

### Step 2: Create the remote log storage directory

Run on the log server only:

``` bash
sudo mkdir -p /var/log/remote
```

The clients do not need this directory. They forward their messages to
the server, and the server stores them.

### Step 3: Create a separate remote logging configuration

Create:

``` bash
sudo vi /etc/rsyslog.d/10-remote.conf
```

Configuration used in the lab:

``` rsyslog
template(name="RemoteLogs" type="string"
         string="/var/log/remote/%FROMHOST-IP%/messages.log")

if ($fromhost-ip != "127.0.0.1") then {
    action(type="omfile" dynaFile="RemoteLogs" createDirs="on")
    stop
}
```

#### Explanation

**Template:**

``` rsyslog
template(name="RemoteLogs" type="string"
         string="/var/log/remote/%FROMHOST-IP%/messages.log")
```

Defines a dynamic file path. `%FROMHOST-IP%` is replaced with the source
IP address of the host that sent the message.

For example, if a message arrives from `10.0.1.11`, the generated path
is:

``` text
/var/log/remote/10.0.1.11/messages.log
```

**Condition:**

``` rsyslog
if ($fromhost-ip != "127.0.0.1") then {
```

Matches messages whose sender IP is not the loopback address
`127.0.0.1`.

This is a simple lab filter for distinguishing remote messages from
local loopback messages. It is not a complete production security
boundary. Production configurations should explicitly identify trusted
remote inputs or source networks.

**File action:**

``` rsyslog
action(type="omfile" dynaFile="RemoteLogs" createDirs="on")
```

-   `action` defines what rsyslog does with a matching message.
-   `omfile` writes the message to a file.
-   `dynaFile` uses the path defined by the `RemoteLogs` template.
-   `createDirs="on"` allows rsyslog to create missing directories.

**Stop:**

``` rsyslog
stop
```

Stops further processing of a message after this rule matches. This
avoids the message continuing through later rules and potentially being
handled again.

### Why use `/etc/rsyslog.d/`?

`/etc/rsyslog.conf` is the main configuration file. `/etc/rsyslog.d/` is
commonly used for additional configuration files.

Separating rules into files makes the configuration easier to maintain.
The main configuration must include the directory's configuration files
for them to be loaded.

Check the include directive:

``` bash
grep -n "rsyslog.d" /etc/rsyslog.conf
```

### Step 4: Validate the configuration

``` bash
sudo rsyslogd -N1
```

A successful validation reports that the configuration check completed.

This checks configuration syntax; it does not prove that remote messages
can reach the server.

### Step 5: Restart and verify rsyslog

``` bash
sudo systemctl restart rsyslog
sudo systemctl status rsyslog
```

Check whether TCP 514 is listening:

``` bash
sudo ss -tlnp | grep 514
```

The lab showed output similar to:

``` text
LISTEN 0 25 0.0.0.0:514 0.0.0.0:* users:(("rsyslogd",...))
LISTEN 0 25 [::]:514 [::]:* users:(("rsyslogd",...))
```

This confirms that rsyslog was listening on TCP 514 on IPv4 and IPv6
wildcard addresses.

It does not by itself prove that a client has successfully delivered a
log message.

------------------------------------------------------------------------

## 7. Client Configuration

Perform the following configuration on **both Client 1 and Client 2**.

### Step 1: Check rsyslog

``` bash
rpm -q rsyslog
sudo systemctl status rsyslog
```

### Step 2: Configure forwarding

Edit:

``` bash
sudo vi /etc/rsyslog.conf
```

Add the following line, replacing the placeholder with the actual
private IP of the central log server:

``` rsyslog
*.* @@SERVER_PRIVATE_IP:514
```

Example only:

``` rsyslog
*.* @@10.0.1.10:514
```

#### Explanation

The general syntax is:

``` text
FACILITY.PRIORITY ACTION
```

In this configuration:

-   First `*` means all facilities.
-   Second `*` means all priorities.
-   `@@` means forward using TCP.
-   `SERVER_PRIVATE_IP` is the central log server's private IP.
-   `514` is the destination port.

Rsyslog uses these forwarding symbols:

  Syntax         Transport
  -------------- -----------
  `@host:514`    UDP
  `@@host:514`   TCP

### Common facilities

  Facility              Meaning
  --------------------- ---------------------------------
  `auth` / `authpriv`   Authentication-related messages
  `cron`                Scheduled task messages
  `daemon`              System daemon messages
  `kern`                Kernel messages
  `mail`                Mail-related messages
  `user`                User-level messages
  `local0`--`local7`    Custom application facilities

### Common priorities

  Priority    Meaning
  ----------- ------------------------------
  `emerg`     System unusable
  `alert`     Immediate action required
  `crit`      Critical condition
  `err`       Error
  `warning`   Warning
  `notice`    Normal but significant event
  `info`      Informational
  `debug`     Debugging information

`*.*` selects all facilities and all priorities that reach rsyslog.

### Step 3: Validate and restart

``` bash
sudo rsyslogd -N1
sudo systemctl restart rsyslog
sudo systemctl status rsyslog
```

Repeat on Client 2 with the same server destination IP.

------------------------------------------------------------------------

## 8. Practical Testing

The purpose of testing is to generate messages on the clients and check
whether they can be viewed locally and received centrally.

### Test 1: Generate an informational/notice message

On Client 1:

``` bash
logger -p user.notice "Client1 application started"
```

Explanation:

-   `logger` sends a syslog message from the command line.
-   `-p` specifies the facility and priority.
-   `user.notice` means the `user` facility and `notice` priority.

### Test 2: Generate an error message

``` bash
logger -p user.err "Client1 application database error"
```

This generates a message with the `user` facility and `err` priority.

### Test 3: Restart SSH

``` bash
sudo systemctl restart sshd
```

Inspect SSH journal entries:

``` bash
sudo journalctl -u sshd -n 20
```

### Test 4: Install HTTPD

``` bash
sudo dnf install httpd -y
```

Inspect service logs:

``` bash
sudo journalctl -u httpd -n 20
```

Package-manager logs can also be inspected separately:

``` bash
sudo tail -n 50 /var/log/dnf.log
```

Not every DNF log entry is necessarily forwarded through rsyslog. A log
file written directly by an application is not automatically forwarded
just because rsyslog is configured to forward syslog messages.

### Check logs locally on a client

``` bash
# Search for test messages in the journal
sudo journalctl | grep "Client1"

# SSH service logs
sudo journalctl -u sshd

# HTTPD service logs
sudo journalctl -u httpd

# Traditional rsyslog text log, if configured
sudo tail -f /var/log/messages
```

### Check logs centrally on the log server

List the remote directory:

``` bash
sudo ls -R /var/log/remote/
```

Inspect Client 1's file:

``` bash
sudo cat /var/log/remote/CLIENT_1_PRIVATE_IP/messages.log
```

Search for the test messages:

``` bash
sudo grep "Client1" /var/log/remote/CLIENT_1_PRIVATE_IP/messages.log
```

Follow new messages live:

``` bash
sudo tail -f /var/log/remote/CLIENT_1_PRIVATE_IP/messages.log
```

Repeat using Client 2's actual private IP.

**Expected directory structure:**

``` text
/var/log/remote/
├── CLIENT_1_PRIVATE_IP/
│   └── messages.log
└── CLIENT_2_PRIVATE_IP/
    └── messages.log
```

The client-specific directories and files are created automatically when
the server receives and processes a matching remote message. The
`FROMHOST-IP` property supplies the source IP, `dynaFile` uses the
dynamic path, and `createDirs="on"` allows missing directories to be
created.

------------------------------------------------------------------------

## 9. End-to-End Working Flow

The complete message flow is:

``` text
1. An event occurs on Client 1
             |
             v
2. The event is collected by the relevant logging path
   (for example, journald or a syslog application)
             |
             v
3. Rsyslog on Client 1 processes the message
             |
             v
4. Client forwarding rule sends it to:
   SERVER_PRIVATE_IP:514
             |
             v
5. AWS networking routes the traffic within the VPC
             |
             v
6. Log Server's Security Group permits TCP 514
             |
             v
7. Rsyslog's imtcp input receives the message
             |
             v
8. Server-side rule matches the remote message
             |
             v
9. FROMHOST-IP identifies the sender's source IP
             |
             v
10. Template + dynaFile generate the destination path
             |
             v
11. createDirs creates the missing client directory
             |
             v
12. omfile writes the message to messages.log
```

This is the main concept behind the lab.

------------------------------------------------------------------------

## 10. Troubleshooting and Problems Encountered

### Problem 1: `firewall-cmd: command not found`

**Observed output:**

``` text
bash: firewall-cmd: command not found
```

**Investigation:**

``` bash
rpm -q firewalld
```

The package was not installed.

**Resolution:**

No need to install `firewalld` solely for this lab. AWS Security Groups
were used to control network access.

**Learning:** `firewall-cmd` is a management command provided by
`firewalld`; it is not available when the package is absent.

### Problem 2: Checking whether the server was listening on TCP 514

**Command:**

``` bash
sudo ss -tlnp | grep 514
```

**What it checks:**

-   `ss` displays socket information.
-   `-t` selects TCP sockets.
-   `-l` displays listening sockets.
-   `-n` displays numeric addresses and ports.
-   `-p` displays the associated process.

**Resolution/verification:** The output showed `rsyslogd` listening on
`0.0.0.0:514` and `[::]:514`.

**Learning:** A running service does not automatically prove that the
expected network port is listening. Verify the listening socket.

### Problem 3: Understanding automatic directory creation

Initially, only the parent directory was created manually:

``` bash
sudo mkdir -p /var/log/remote
```

The client-specific directories were not created manually.

**Resolution:** The server-side template and file action used:

``` rsyslog
dynaFile="RemoteLogs" createDirs="on"
```

**Learning:** Rsyslog can generate a destination path from message
properties and create the required directories when writing messages.

### Problem 4: Distinguishing local logs from centralized logs

**Investigation commands:**

``` bash
sudo journalctl -u sshd
sudo journalctl -u httpd
sudo tail -f /var/log/messages
```

**Learning:** `journalctl` reads the systemd journal.
`/var/log/messages` is a traditional text log commonly written by
rsyslog. They are separate logging interfaces and need not contain
identical entries.

### General troubleshooting checklist

If a message does not appear on the central server, check in this order:

1.  Confirm rsyslog is installed and running on both client and server.
2.  Validate the configuration on both sides using `sudo rsyslogd -N1`.
3.  Confirm the server is listening on TCP 514 using
    `sudo ss -tlnp | grep 514`.
4.  Verify the client is forwarding to the correct private IP and port.
5.  Check the server Security Group inbound rule for TCP 514.
6.  Check subnet routing and network ACLs if the instances are in
    different subnets.
7.  Check host firewall rules if a Linux firewall is installed and
    active.
8.  Check rsyslog service messages and logs for errors.
9.  Confirm that the server-side filter matches the message and that the
    destination directory is writable.
10. Generate a fresh test message and check the central file again.

Useful commands:

``` bash
sudo systemctl status rsyslog
sudo rsyslogd -N1
sudo ss -tlnp | grep 514
sudo journalctl -u rsyslog -n 50
sudo ls -lR /var/log/remote/
```

------------------------------------------------------------------------

## 11. Limitations and Production Improvements

This lab demonstrates basic centralized syslog forwarding. It is not a
complete production logging platform.

  -----------------------------------------------------------------------
  Improvement                         Why it matters
  ----------------------------------- -----------------------------------
  Syslog over TLS                     Encrypts log traffic in transit and
                                      helps authenticate endpoints

  Persistent queues                   Helps buffer messages during
                                      temporary server outages

  Log rotation                        Prevents log files from growing
                                      without limits

  Retention policy                    Defines how long logs should be
                                      kept

  File permissions                    Restricts access to collected logs

  Explicit source restrictions        Limits which systems can submit
                                      remote logs

  Monitoring and alerting             Helps detect forwarding failures
                                      and service outages

  Linux Audit (`auditd`)              Captures configured
                                      security-relevant activities in
                                      more detail
  -----------------------------------------------------------------------

### Important limitation: command auditing

Forwarding `*.*` does not mean every command typed by every user is
captured.

For detailed security auditing, Linux Audit (`auditd`) can be configured
to record selected events such as authentication activity, changes to
important files, and configured system-call activity.

Similarly, a package manager may write details directly to its own log
file. Those entries are not automatically forwarded unless they are also
sent through a logging path that rsyslog reads, or a separate collection
mechanism is configured.

### Important limitation: delivery reliability

TCP provides reliable transport while a connection is operating, but a
basic forwarding rule does not guarantee that every message survives a
prolonged server outage or is committed to disk.

For production, configure and test rsyslog queues, retry behavior,
disk-assisted/persistent buffering, monitoring, and retention.

------------------------------------------------------------------------

## 12. Key Commands Cheat Sheet

  -----------------------------------------------------------------------
  Command                             Purpose
  ----------------------------------- -----------------------------------
  `cat /etc/redhat-release`           Check RHEL version

  `hostname -I`                       Display assigned IP addresses

  `rpm -q rsyslog`                    Check whether rsyslog is installed

  `systemctl status rsyslog`          Check rsyslog service status

  `systemctl restart rsyslog`         Restart rsyslog

  `rsyslogd -N1`                      Validate rsyslog configuration

  `ss -tlnp \| grep 514`              Check TCP 514 listener

  `journalctl`                        View system journal

  `journalctl -u sshd`                View SSH service journal entries

  `journalctl -u httpd`               View HTTPD service journal entries

  `logger -p user.notice "message"`   Generate a syslog test message

  `tail -f /var/log/messages`         Follow traditional messages log, if
                                      present

  `ls -R /var/log/remote/`            Inspect central remote log
                                      directories

  `tail -f /path/to/messages.log`     Follow a client-specific central
                                      log file
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 13. Interview Explanation: How I Implemented This Lab

"I implemented a centralized logging setup using three RHEL 10 EC2
instances on AWS. One instance acted as the central log server, while
the other two acted as clients.

I configured rsyslog on the server to load the TCP input module and
listen on port 514. On both clients, I configured rsyslog to forward all
facilities and priorities to the central server using TCP.

On the server, I created a separate configuration file under
`/etc/rsyslog.d/`. I used an rsyslog template with the `FROMHOST-IP`
property to generate a separate log path for each client. With
`dynaFile` and `createDirs`, rsyslog could create client-specific
directories and store their messages automatically.

I used AWS Security Groups to allow the required network traffic and
private IP addresses for communication within the VPC. I also used
`journalctl` and `logger` to inspect and generate test events, and
verified the rsyslog listener using `ss`.

The lab helped me understand Linux logging, journald, rsyslog, syslog
forwarding, TCP networking, AWS Security Groups, and centralized log
storage."

------------------------------------------------------------------------

## 14. Final Learning Checklist

-   [ ] Understand why centralized logging is needed.
-   [ ] Understand VPC, CIDR, subnet, and private IP communication.
-   [ ] Understand AWS Security Groups vs. Linux firewalld.
-   [ ] Understand systemd and systemd-journald.
-   [ ] Understand how rsyslog works with other logging sources.
-   [ ] Understand syslog facility and priority.
-   [ ] Understand TCP 514 and the difference between `@` and `@@`.
-   [ ] Understand `imtcp`, `omfile`, templates, `dynaFile`, and
    `createDirs`.
-   [ ] Understand the purpose of `/etc/rsyslog.conf` and
    `/etc/rsyslog.d/`.
-   [ ] Generate test messages with `logger`.
-   [ ] Inspect local logs with `journalctl`.
-   [ ] Verify remote log storage on the central server.
-   [ ] Explain the end-to-end flow without referring to the README.

------------------------------------------------------------------------

## Conclusion

This lab demonstrates how multiple Linux systems can send syslog
messages to a central RHEL 10 server using rsyslog over TCP.

The most important takeaway is understanding the complete path:

**Event on client → logging pipeline → rsyslog forwarding → TCP 514 →
central rsyslog → client-specific directory → messages.log.**

Centralized logging makes troubleshooting and monitoring easier across
multiple Linux machines and provides a foundation for more advanced
logging and security-monitoring systems.
