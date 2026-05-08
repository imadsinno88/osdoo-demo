FROM php:8.2-apache

RUN apt-get update && apt-get install -y \
    git \
    curl \
    unzip \
    zip \
    libzip-dev \
    libpq-dev \
&& docker-php-ext-install pdo pdo_mysql pdo_pgsql pgsql zip
RUN a2enmod rewrite

COPY --from=composer:latest /usr/bin/composer /usr/bin/composer

COPY backend/ /var/www/html/

WORKDIR /var/www/html
RUN touch database/database.sqlite
RUN composer install --no-dev --optimize-autoloader

RUN sed -i 's!/var/www/html!/var/www/html/public!g' /etc/apache2/sites-available/000-default.conf

RUN echo '<Directory /var/www/html/public>\n\
AllowOverride All\n\
Require all granted\n\
</Directory>' >> /etc/apache2/apache2.conf

RUN chown -R www-data:www-data /var/www/html \
    && chmod -R 775 storage bootstrap/cache

EXPOSE 80

CMD php artisan migrate --force && php artisan db:seed --class=DemoRestaurantSeeder --force && php artisan db:seed --class=RenderImportSeeder --force && php artisan optimize:clear && apache2-foreground