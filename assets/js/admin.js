/**
 * KickWP Admin JavaScript
 */

(function($) {
    'use strict';

    class KickWPAdmin {
        constructor() {
            this.init();
        }

        init() {
            this.bindEvents();
            this.loadChannels();
            this.loadCategories();
        }

        bindEvents() {
            // OAuth connect button
            $('#kickwp-oauth-connect').on('click', (e) => {
                e.preventDefault();
                this.connectOAuth();
            });

            // Refresh channels button
            $('#kickwp-refresh').on('click', (e) => {
                e.preventDefault();
                this.loadChannels(true);
            });

            // Search functionality
            $('#kickwp-search').on('click', (e) => {
                e.preventDefault();
                this.toggleSearch();
            });

            $('#kickwp-search-input').on('keypress', (e) => {
                if (e.which === 13) {
                    e.preventDefault();
                    this.searchChannels();
                }
            });

            // Category filter
            $('#kickwp-category-filter').on('change', (e) => {
                this.loadChannels(true);
            });

            // View options
            $('#kickwp-show-all, #kickwp-show-own-only').on('change', (e) => {
                this.loadChannels(true);
            });

            // Edit channel buttons
            $(document).on('click', '.kickwp-edit-channel', (e) => {
                e.preventDefault();
                const channelSlug = $(e.currentTarget).data('slug');
                this.openEditModal(channelSlug);
            });

            // View channel buttons
            $(document).on('click', '.kickwp-view-channel', (e) => {
                e.preventDefault();
                const channelSlug = $(e.currentTarget).data('slug');
                window.open(`https://kick.com/${channelSlug}`, '_blank');
            });

            // Modal close events
            $(document).on('click', '.kickwp-close', (e) => {
                e.preventDefault();
                this.closeModal();
            });

            $(document).on('click', '.kickwp-modal', (e) => {
                if (e.target === e.currentTarget) {
                    this.closeModal();
                }
            });

            // Add tag functionality
            $(document).on('click', '.kickwp-add-tag', (e) => {
                e.preventDefault();
                this.addTag();
            });

            // Remove tag functionality
            $(document).on('click', '.kickwp-tag-remove', (e) => {
                e.preventDefault();
                $(e.currentTarget).parent().remove();
            });

            // Form submission
            $(document).on('submit', '#kickwp-edit-form', (e) => {
                e.preventDefault();
                this.updateChannel();
            });
        }

        connectOAuth() {
            $.ajax({
                url: kickwp_ajax.ajax_url,
                type: 'POST',
                data: {
                    action: 'kickwp_oauth_callback',
                    nonce: kickwp_ajax.nonce
                },
                success: (response) => {
                    if (response.success) {
                        window.location.href = response.data.oauth_url;
                    } else {
                        this.showError(response.data || 'Failed to initiate OAuth');
                    }
                },
                error: (xhr, status, error) => {
                    this.showError('OAuth error: ' + error);
                }
            });
        }

        loadChannels(forceRefresh = false) {
            this.showLoading();

            const searchTerm = $('#kickwp-search-input').val().trim();
            const categoryId = $('#kickwp-category-filter').val();
            const showAll = $('#kickwp-show-all').is(':checked');
            const showOwnOnly = $('#kickwp-show-own-only').is(':checked');

            const data = {
                action: 'kickwp_get_channels',
                nonce: kickwp_ajax.nonce
            };

            if (searchTerm) {
                data.search = searchTerm;
            }

            if (categoryId) {
                data.category_id = categoryId;
            }

            if (showOwnOnly) {
                data.own_channels_only = true;
            }

            if (forceRefresh) {
                data.force_refresh = true;
            }

            $.ajax({
                url: kickwp_ajax.ajax_url,
                type: 'POST',
                data: data,
                success: (response) => {
                    if (response.success) {
                        this.renderChannels(response.data);
                    } else {
                        this.showError(response.data || 'Failed to load channels');
                    }
                },
                error: (xhr, status, error) => {
                    this.showError('AJAX error: ' + error);
                }
            });
        }

        loadCategories() {
            $.ajax({
                url: kickwp_ajax.ajax_url,
                type: 'POST',
                data: {
                    action: 'kickwp_get_categories',
                    nonce: kickwp_ajax.nonce
                },
                success: (response) => {
                    if (response.success) {
                        this.renderCategories(response.data);
                    }
                },
                error: (xhr, status, error) => {
                    console.log('Categories load error:', error);
                }
            });
        }

        renderCategories(data) {
            const select = $('#kickwp-category-filter');

            if (!data.data || data.data.length === 0) {
                return;
            }

            data.data.forEach(category => {
                select.append(`<option value="${category.id}">${category.name}</option>`);
            });
        }

        searchChannels() {
            const searchTerm = $('#kickwp-search-input').val().trim();
            if (!searchTerm) {
                this.loadChannels();
                return;
            }

            this.showLoading();

            $.ajax({
                url: kickwp_ajax.ajax_url,
                type: 'POST',
                data: {
                    action: 'kickwp_get_channels',
                    nonce: kickwp_ajax.nonce,
                    search: searchTerm
                },
                success: (response) => {
                    if (response.success) {
                        this.renderChannels(response.data);
                    } else {
                        this.showError(response.data || 'Search failed');
                    }
                },
                error: (xhr, status, error) => {
                    this.showError('Search error: ' + error);
                }
            });
        }

        renderChannels(data) {
            const container = $('#kickwp-channels');

            if (!data.data || data.data.length === 0) {
                container.html('<div class="kickwp-error">No channels found</div>');
                return;
            }

            let html = '';

            data.data.forEach(channel => {
                html += this.renderChannelCard(channel);
            });

            container.html(html);
        }

        renderChannelCard(channel) {
            const isLive = channel.stream && channel.stream.is_live;
            const viewerCount = channel.stream ? channel.stream.viewer_count : 0;
            const thumbnail = channel.stream ? channel.stream.thumbnail : channel.banner_picture;
            const streamTitle = channel.stream_title || channel.channel_description || 'Untitled Stream';

            // Determine if this is the user's own channel
            const isOwnChannel = channel.broadcaster_user_id && channel.is_own_channel;

            return `
                <div class="kickwp-channel-card">
                    <div class="kickwp-channel-thumbnail ${thumbnail ? '' : 'kickwp-no-image'}">
                        ${thumbnail ? `<img src="${thumbnail}" alt="${streamTitle}" onerror="this.style.display='none'; this.parentElement.classList.add('kickwp-no-image'); this.parentElement.innerHTML += '${channel.slug.charAt(0).toUpperCase()}'">` : channel.slug.charAt(0).toUpperCase()}
                    </div>

                    <div class="kickwp-channel-header">
                        <div class="kickwp-channel-avatar">
                            ${channel.slug.charAt(0).toUpperCase()}
                        </div>
                        <div class="kickwp-channel-info">
                            <h3>${streamTitle}</h3>
                            <p class="kickwp-channel-slug">@${channel.slug}</p>
                            ${isOwnChannel ? '<span class="kickwp-own-channel">Your Channel</span>' : ''}
                        </div>
                    </div>

                    ${channel.channel_description ? `<p class="kickwp-channel-description">${channel.channel_description}</p>` : ''}

                    <div class="kickwp-stream-info">
                        <div class="kickwp-stream-status">
                            <div class="kickwp-status-indicator ${isLive ? 'kickwp-status-live' : 'kickwp-status-offline'}"></div>
                            <span>${isLive ? 'Live' : 'Offline'}</span>
                            ${isLive ? `<span class="kickwp-viewer-count">${viewerCount} viewers</span>` : ''}
                        </div>
                        ${channel.category ? `<small>Category: ${channel.category.name}</small>` : ''}
                    </div>

                    <div class="kickwp-channel-actions">
                        ${isOwnChannel ? `<button class="kickwp-btn kickwp-btn-primary kickwp-edit-channel" data-slug="${channel.slug}">Edit</button>` : ''}
                        <a href="https://kick.com/${channel.slug}" target="_blank" class="kickwp-btn kickwp-btn-secondary kickwp-view-channel" data-slug="${channel.slug}">
                            View Channel
                        </a>
                    </div>
                </div>
            `;
        }

        toggleSearch() {
            const searchInput = $('#kickwp-search-input');
            const searchBtn = $('#kickwp-search');

            if (searchInput.is(':visible')) {
                searchInput.hide();
                searchBtn.text('Search Channels');
            } else {
                searchInput.show();
                searchBtn.text('Search');
                searchInput.focus();
            }
        }

        openEditModal(channelSlug) {
            // Find channel data
            const channelCard = $(`.kickwp-edit-channel[data-slug="${channelSlug}"]`).closest('.kickwp-channel-card');
            const channelTitle = channelCard.find('h3').text();
            const channelDesc = channelCard.find('.kickwp-channel-description').text();

            // Reset form
            $('#kickwp-edit-form')[0].reset();
            $('.kickwp-tags-container').empty();

            // Set current values
            $('#kickwp-channel-title').val(channelTitle);
            $('#kickwp-channel-description').val(channelDesc);

            // Store channel slug for update
            $('#kickwp-channel-slug').val(channelSlug);

            // Show modal
            $('.kickwp-modal').show();
        }

        closeModal() {
            $('.kickwp-modal').hide();
        }

        addTag() {
            const tagInput = $('#kickwp-new-tag');
            const tagValue = tagInput.val().trim();

            if (!tagValue) return;

            const tagHtml = `
                <span class="kickwp-tag">
                    ${tagValue}
                    <span class="kickwp-tag-remove">&times;</span>
                </span>
            `;

            $('.kickwp-tags-container').append(tagHtml);
            tagInput.val('');
        }

        updateChannel() {
            const formData = new FormData($('#kickwp-edit-form')[0]);
            const tags = [];

            $('.kickwp-tag').each(function() {
                tags.push($(this).text().trim());
            });

            formData.append('custom_tags', JSON.stringify(tags));
            formData.append('action', 'kickwp_update_channel');
            formData.append('nonce', kickwp_ajax.nonce);

            $.ajax({
                url: kickwp_ajax.ajax_url,
                type: 'POST',
                data: formData,
                processData: false,
                contentType: false,
                success: (response) => {
                    if (response.success) {
                        this.showSuccess(response.data || 'Channel updated successfully');
                        this.closeModal();
                        this.loadChannels(true); // Refresh data
                    } else {
                        this.showError(response.data || 'Update failed');
                    }
                },
                error: (xhr, status, error) => {
                    this.showError('Update error: ' + error);
                }
            });
        }

        showLoading() {
            $('#kickwp-channels').html('<div class="kickwp-loading">Loading channels...</div>');
        }

        showError(message) {
            const notice = $('#kickwp-notice');
            notice.removeClass('notice-success').addClass('notice-error').show();
            $('#kickwp-notice-message').text(message);

            setTimeout(() => {
                notice.fadeOut();
            }, 5000);
        }

        showSuccess(message) {
            const notice = $('#kickwp-notice');
            notice.removeClass('notice-error').addClass('notice-success').show();
            $('#kickwp-notice-message').text(message);

            setTimeout(() => {
                notice.fadeOut();
            }, 3000);
        }
    }

    // Initialize when document is ready
    $(document).ready(function() {
        new KickWPAdmin();
    });

})(jQuery);