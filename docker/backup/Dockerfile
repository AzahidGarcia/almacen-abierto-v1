# Imagen del respaldo externo: herramientas de Postgres 16 + age (cifrado con
# llave pública) + aws-cli (subida a S3 con Object Lock) + openssl (Content-MD5).
# La usa el servicio backup-externo de docker-compose.yml.
FROM postgres:16-alpine
RUN apk add --no-cache age aws-cli openssl
COPY scripts/respaldo-externo.sh /usr/local/bin/respaldo-externo.sh
RUN chmod 755 /usr/local/bin/respaldo-externo.sh
# Corre como el usuario sin privilegios de la imagen, no como root.
USER postgres
ENTRYPOINT ["/usr/local/bin/respaldo-externo.sh"]
CMD ["--ciclo"]
