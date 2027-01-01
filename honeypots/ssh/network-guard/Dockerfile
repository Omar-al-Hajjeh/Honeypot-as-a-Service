FROM alpine:3.21
RUN apk add --no-cache iptables ip6tables
COPY firewall.sh /usr/local/bin/firewall.sh
RUN chmod 0555 /usr/local/bin/firewall.sh
ENTRYPOINT ["/usr/local/bin/firewall.sh"]
